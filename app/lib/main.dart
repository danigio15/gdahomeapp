/// L'app di casa.
///
/// Il portone tiene aperto **un** collegamento — una casa alla volta — e decide
/// cosa far vedere: la schermata per aggiungere una casa se non ce n'e'
/// nessuna, la home se c'e'. Tutto quello che le schermate sanno della rete
/// passa da li'.
library;

import 'dart:async';

import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, kIsWeb, TargetPlatform;
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart' show MethodChannel;
import 'package:flutter_localizations/flutter_localizations.dart';

import 'aggiornamento_obbligatorio.dart';
import 'auto/in_auto.dart' as auto;
import 'auto/qui.dart' as al_lauto;
import 'casa/archivio_delle_case.dart';
import 'casa/cassaforte.dart';
import 'casa/collegamento.dart';
import 'casa/dispensa/dispensa.dart' show dispensaDiQuestoSistema;
import 'casa/il_lucchetto.dart';
import 'casa/impostazioni.dart';
import 'casa/la_finestra.dart';
import 'casa/la_guardia.dart';
import 'notifiche/dietro_il_velo.dart';
import 'notifiche/postino.dart';
import 'parole.dart';
import 'muro/sul_muro.dart';
import 'ponte/centralino.dart';
import 'ponte/il_link.dart';
import 'ponte/invito.dart';
import 'schermate/aggiungi_casa.dart';
import 'schermate/caricamento.dart';
import 'schermate/di_chi_e.dart';
import 'schermate/home.dart';
import 'schermate/l_antifurto.dart';
import 'schermate/le_case.dart';
import 'schermate/misure.dart';
import 'schermate/navigatore_qui/qui.dart' as navigatore;
import 'schermate/novita.dart' show LeNovitaDellApp;
import 'licenza/negozio.dart';
import 'misure/diario_dell_avvio.dart';
import 'casa/lo_schermo.dart' show loSchermoRimetti;
import 'plancia/memoria_della_plancia.dart';
import 'schermate/plancia_vera.dart';
import 'salute/ad_app_chiusa.dart';
import 'salute/lettore.dart';
import 'salute/postino_della_salute.dart';
import 'salute/whoop/collegamento_whoop.dart';
import 'salute/whoop/lettore_con_whoop.dart';
import 'schermate/premium.dart';
import 'schermate/riconoscimento.dart';
import 'vestito/sfondo.dart';
import 'vestito/tema.dart';

/// Acceso solo nella versione costruita per il collaudo, con
/// `--dart-define=COLLAUDO=true`.
///
/// Serve a una cosa sola: **poter guardare l'app da fuori**. Flutter disegna
/// su una tela, quindi in una pagina web non c'e' nessun bottone da premere e
/// nessun testo da leggere per chi non ha gli occhi — un programma che guida
/// il browser, o una persona che usa un lettore di schermo. L'albero
/// dell'accessibilita' e' quello che li rimette, ed e' anche il motivo per cui
/// tenerlo acceso non e' un trucco da collaudo: e' la stessa cosa che serve a
/// chi l'app la usa senza vederla.
///
/// `bool.fromEnvironment` si decide quando si costruisce, non quando si gira:
/// nella versione che va sui telefoni questa riga non c'e' proprio.
const bool _perIlCollaudo = bool.fromEnvironment('COLLAUDO');

/// Il secondo ingresso dell'app: il comando che l'auto ha lasciato scritto,
/// eseguito senza schermo (`auto/in_auto.dart`).
///
/// Sta qui e non li' perche' e' li' che Flutter lo cerca: `DartEntrypoint` con
/// un nome solo guarda in `package:gdahome/main.dart`. Il lavoro e' tutto
/// nell'altro file; questa e' la porta.
@pragma('vm:entry-point')
Future<void> inAuto() => auto.inAuto();

/// Il terzo ingresso: la salute ad app chiusa su Android, in un motore senza
/// schermo acceso dal giro di WorkManager (`LaSaluteAdAppChiusa.kt`). Un
/// filo suo con la casa, che si chiude finito il giro; il postino legge lo
/// stesso file delle scelte dell'app, e il quarto d'ora vale per tutti e due.
@pragma('vm:entry-point')
Future<void> saluteAdAppChiusa() async {
  WidgetsFlutterBinding.ensureInitialized();
  /* Dove la Salute non c'e' (`laSaluteCe`) un giro rimasto acceso si spegne
   * e basta. */
  if (!laSaluteCe) {
    await spegniLaSaluteAdAppChiusa();
    return;
  }
  laLingua = linguaPer([
    for (final quale in WidgetsBinding.instance.platformDispatcher.locales)
      quale.languageCode,
  ]);
  /* L'archivio delle case si rilegge prima di ogni scrittura: l'app puo'
   * essere aperta in un altro motore, e una copia vecchia di qui non deve
   * riscrivere sopra una casa appena aggiunta o tolta. */
  final collegamento = Collegamento(
    archivio: ArchivioDelleCase(
      const CassaforteDelSistema(),
      rileggePrimaDiScrivere: true,
    ),
  );
  SvegliaDellaSalute(
    postino:
        PostinoDellaSalute(
            lettore: LettoreConWhoop(lettoreDiQuestoSistema(), whoopDellApp()),
          )
          ..sbloccata = () {
            final licenza = collegamento.licenza;
            return !licenza.controlliAccesi || licenza.premium;
          }
          /* Nessuno schermo: nessun permesso da chiedere. */
          ..siPuoChiedere = (() => false),
    laCasa: () => collegamento,
    condiviso: false,
  ).accendi();
}

/// Il postino della salute dell'app: uno solo, per la schermata e per la
/// sveglia ad app chiusa, cosi' il quarto d'ora e l'invio in corso sono gli
/// stessi per tutti. Di GdAHome Premium: la licenza della casa in uso, come
/// per le altre voci col lucchetto (`home.dart`, `_bloccate`).
PostinoDellaSalute postinoDellaSaluteDellApp() => PostinoDellaSalute.istanza ??=
    PostinoDellaSalute(
        lettore: LettoreConWhoop(lettoreDiQuestoSistema(), whoopDellApp()),
      )
      ..sbloccata = () {
        final licenza = ilFiloConLaCasa().licenza;
        return !licenza.controlliAccesi || licenza.premium;
      }
      ..davanti = appDavanti
      ..siPuoChiedere = () =>
          WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed;

/// L'account WHOOP collegato, se c'e': uno solo, per la pagina, il lettore
/// della Salute e il link di ritorno dal consenso.
CollegamentoWhoop whoopDellApp() =>
    CollegamentoWhoop.istanza ??= CollegamentoWhoop();

/// Se l'app sta davanti a qualcuno.
///
/// `resumed` si'; `paused`, `hidden`, `detached` no. In mezzo — `inactive`,
/// o nessuno stato ancora — non basta lo stato di Flutter:
/// - **sull'iPhone** `inactive` arriva anche a un'app svegliata da Salute in
///   background, se iOS le collega la scena: lo si chiede al telefono
///   (`siStaDavanti`, una scena del telefono in primo piano);
/// - **su Android** senza stato vuol dire nessuna activity — il motore di
///   Android Auto — e allora nessuno davanti; `inactive` e' l'app aperta con
///   sopra una finestra del sistema, e qualcuno c'e'.
Future<bool> appDavanti() =>
    statoDavanti(WidgetsBinding.instance.lifecycleState, android: _android);

bool get _android => !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

/// [appDavanti], con lo stato e il telefono passati da fuori per le prove.
Future<bool> statoDavanti(
  AppLifecycleState? stato, {
  required bool android,
  Future<bool> Function() chiediAlTelefono = siStaDavanti,
}) async {
  switch (stato) {
    case AppLifecycleState.resumed:
      return true;
    case AppLifecycleState.paused ||
        AppLifecycleState.hidden ||
        AppLifecycleState.detached:
      return false;
    case AppLifecycleState.inactive || null:
      if (android) return stato == AppLifecycleState.inactive;
      return chiediAlTelefono();
  }
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  /* Il diario dell'avvio (`misure/diario_dell_avvio.dart`): per primo, cosi'
   * se l'app si ferma prima di farsi vedere si sa dove. «Senza schermo» e'
   * il motore acceso da Android Auto prima che qualcuno apra l'app. */
  final diario = DiarioDellAvvio.io;
  diario.passo(
    WidgetsBinding.instance.lifecycleState == null
        ? 'main, senza schermo'
        : 'main, ${WidgetsBinding.instance.lifecycleState!.name}',
  );
  _ascoltaLaDomandaDellAvvio(diario);
  if (!kIsWeb) {
    unawaited(
      diario.ricordaIlPrecedente(dispensaDiQuestoSistema(nome: 'avvio.txt')),
    );
  }
  /* **Niente app a tutto schermo.**
   *
   * L'avevo accesa perche' la plancia sembrasse una pagina sola invece che
   * una pagina dentro una cornice. Il prezzo, sul telefono, era che il
   * riquadro finiva sotto i tasti di Android: la barra della plancia sta a
   * diciotto punti dal fondo della sua finestra, e se la finestra arriva
   * sotto i tasti quei diciotto punti ci finiscono in mezzo. Per rimetterla
   * a posto bisogna sapere quanto sono alti quei tasti, e quel numero — qui,
   * su questo telefono — non arrivava: si leggeva zero. Senza il numero non
   * c'e' regola che tenga, e allora si lascia fare al telefono: la finestra
   * si ferma dove cominciano i tasti, e la barra della plancia sta dove
   * deve. L'aria in cima resta poca lo stesso, che quella la decide la
   * pagina. */
  if (_perIlCollaudo) {
    SemanticsBinding.instance.ensureSemantics();
  }
  /* In che lingua parla l'app: la decide il telefono.
   *
   * Si decide **prima** di disegnare, e non dentro una schermata, perche' le
   * frasi non stanno tutte dentro una schermata: ci sono quelle del filo e
   * quelle della pagina che il servitore compone da se' (vedi
   * `parole.dart`). */
  laLingua = linguaPer([
    for (final quale in WidgetsBinding.instance.platformDispatcher.locales)
      quale.languageCode,
  ]);
  /* Le impostazioni si leggono **prima** del primo disegno: dentro c'e' il
   * lucchetto, e l'app deve sapere se va coperta prima di mostrare la casa.
   * E' un file piccolo, e intanto si vede la schermata d'avvio del sistema.
   *
   * Ma con un tetto: e' l'unica cosa che si aspetta prima di `runApp`, e
   * passa da un canale col sistema (la cartella dell'app). Se non risponde,
   * senza tetto il primo fotogramma non arriva mai, e l'app resta sul
   * marchio del sistema per sempre. Oltre il tetto si parte lo stesso: il
   * portone le trova non ancora lette, e decide il lucchetto quando arrivano
   * (come gia' fa dove l'app la monta qualcun altro). */
  final impostazioni = Impostazioni(
    sulTelefono: !kIsWeb,
    android: !kIsWeb && defaultTargetPlatform == TargetPlatform.android,
  );
  final lette = await aspettaAlPiu(
    impostazioni.carica,
    attesaDelleImpostazioni,
    seFallisce: (errore) => diario.passo('impostazioni: $errore'),
  );
  diario.passo('impostazioni: ${lette.nome}');
  /* Il navigatore in auto, dove c'e': se si sale in macchina, gdanav si
   * accende anche senza aprire la sua sezione, e l'auto della plancia gli
   * arriva anche senza la schermata. */
  navigatore.ascoltaLAuto(
    apriIlFilo: apriIlFiloConLaCasa,
    laCasa: ilFiloConLaCasa,
  );
  /* Il comando lasciato in macchina lo esegue questo motore, col filo con la
   * casa dell'app: sull'iPhone sempre, e su Android nella versione col
   * navigatore in auto, dove questo motore e' acceso da quando si e' saliti
   * (`IlPonteDellAuto.kt` lo cerca prima di accenderne un altro). Senza, su
   * Android lo esegue un motore a parte, senza schermo (`inAuto`, qui
   * sopra). */
  if (!kIsWeb) {
    auto.ascoltaIlColpetto(laCasaDellApp: ilFiloConLaCasa);
  }
  /* La salute ad app chiusa (`salute/ad_app_chiusa.dart`): sull'iPhone e'
   * Salute che sveglia l'app, e l'app parte da qui senza schermo davanti;
   * su Android, nella versione col navigatore in auto, il giro trova acceso
   * questo motore. Il filo e' quello dell'app: finito l'invio, se nessuno
   * guarda e non si e' in macchina, torna a riposo. */
  if (laSaluteCe) {
    SvegliaDellaSalute(
      postino: postinoDellaSaluteDellApp(),
      laCasa: ilFiloConLaCasa,
      puoRiposare: () {
        final stato = WidgetsBinding.instance.lifecycleState;
        return stato != AppLifecycleState.resumed &&
            stato != AppLifecycleState.inactive &&
            !navigatore.inMacchina.value;
      },
    ).accendi();
  } else if (!kIsWeb) {
    /* Un telefono senza Salute: il giro di una versione di prima si spegne. */
    unawaited(spegniLaSaluteAdAppChiusa());
  }
  /* Il giorno dei pagamenti: se questa costruzione e' sotto la versione
   * minima, l'app si copre con la pagina «aggiornala». Non si aspetta: la
   * minima ricordata arriva in un attimo, quella nuova quando risponde il
   * centralino. Nel browser e nelle costruzioni di prova non fa niente. */
  accendiLaVersioneMinima();
  runApp(AppDiCasa(impostazioni: impostazioni));
  diario.passo('runApp');
  _segnaIlPrimoFotogramma(diario);
}

/// Quanto `main` aspetta le impostazioni prima di disegnare comunque.
const attesaDelleImpostazioni = Duration(seconds: 4);

/// Quanto il portone aspetta il filo con la casa prima di far vedere l'app
/// comunque (vedi [_PortoneState._accendi]).
///
/// Si vede lo stesso: con la casa ancora «in cammino» la home mostra la
/// stessa attesa della plancia, nello stesso punto e con lo stesso tempo
/// (`schermate/caricamento.dart`). Cambia solo che da li' in poi lo stato lo
/// dice la home — «Non trovo la casa», «Sto continuando a provare», col menu
/// e «Riprova» — invece di un'attesa che non sa di essere ferma.
const attesaDelFiloAllAvvio = Duration(seconds: 10);

/// «Ci sei?» dalla parte nativa, quando il primo fotogramma tarda: si
/// risponde col diario. Se il Dart non risponde affatto, `MainActivity` lo
/// scrive nel registro, ed e' gia' una risposta.
void _ascoltaLaDomandaDellAvvio(DiarioDellAvvio diario) {
  if (kIsWeb) return;
  const MethodChannel(canaleDellAvvio).setMethodCallHandler((chiamata) async {
    if (chiamata.method != 'ciSei') return null;
    return diario.riassunto;
  });
}

/// Il primo fotogramma **sullo schermo**, non solo composto: un motore
/// acceso da Android Auto compone senza schermo, e questo arriva solo quando
/// un'activity lo mostra davvero. E il passo dopo, «davanti» e «dietro»,
/// per sapere se e quando un'activity si e' attaccata.
void _segnaIlPrimoFotogramma(DiarioDellAvvio diario) {
  final legame = WidgetsBinding.instance;
  unawaited(
    legame.waitUntilFirstFrameRasterized.then((_) {
      diario.passo('primo fotogramma a schermo');
      /* Adesso un'activity c'e': le si chiede cos'ha visto la guardia del
       * primo disegno, anche negli avvii di prima, per la segnalazione. */
      if (_android) unawaited(diario.chiediAllaGuardia());
    }),
  );
  legame.addObserver(_OcchioDellAvvio(diario));
}

class _OcchioDellAvvio with WidgetsBindingObserver {
  _OcchioDellAvvio(this.diario);
  final DiarioDellAvvio diario;

  @override
  void didChangeAppLifecycleState(AppLifecycleState stato) {
    /* Solo quelli che dicono qualcosa: «hidden» e «inactive» passano in un
     * attimo fra gli altri due. */
    if (stato == AppLifecycleState.resumed ||
        stato == AppLifecycleState.paused ||
        stato == AppLifecycleState.detached) {
      diario.passo('app ${stato.name}');
    }
    /* A ogni ritorno: la guardia puo' aver visto qualcosa anche dopo il
     * primo fotogramma di questo motore, che resta acceso per giorni. */
    if (stato == AppLifecycleState.resumed && _android) {
      unawaited(diario.chiediAllaGuardia());
    }
  }
}

class AppDiCasa extends StatefulWidget {
  const AppDiCasa({
    super.key,
    this.cassaforte,
    this.collegamento,
    this.plancia,
    this.impostazioni,
    this.link,
  });

  /// Sostituibili nelle prove, dove il portachiavi, la rete e il WebView non
  /// ci sono.
  final Cassaforte? cassaforte;
  final Collegamento? collegamento;
  final FabbricaDellaPlancia? plancia;

  /// Le impostazioni gia' lette: le legge `main`, prima del primo disegno.
  final Impostazioni? impostazioni;

  /// I link che aprono l'app (vedi [Portone.link]).
  final Stream<Uri>? link;

  @override
  State<AppDiCasa> createState() => _AppDiCasaState();
}

class _AppDiCasaState extends State<AppDiCasa> with WidgetsBindingObserver {
  /// Il velo del lucchetto, quando c'e'. Lo decide il portone, e si disegna
  /// qui, sopra il navigatore: vedi [SopraTutto].
  final _velo = ValueNotifier<Widget?>(null);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _velo.dispose();
    super.dispose();
  }

  /* La lingua del telefono cambiata mentre l'app e' aperta.
   *
   * Succede: si va nelle impostazioni, si cambia lingua, si torna. L'app si
   * ridisegna nella lingua nuova senza riaprirla.
   *
   * La plancia no: quella e' una pagina, e la sua lingua l'ha decisa il
   * servitore quando l'ha aperta. Si rimette in pari alla prima ricarica —
   * toccare «Plancia» quando ci si e' gia' — e non si ricarica da qui: una
   * pagina che si ricarica da sola mentre uno guarda la casa e' peggio di una
   * scritta in due lingue per un minuto. */
  @override
  void didChangeLocales(List<Locale>? quelle) {
    /* Sul pannello a muro la lingua e' quella della casa, non di Android. */
    if (sulMuro) return;
    final adesso = linguaPer([
      for (final quale in quelle ?? const <Locale>[]) quale.languageCode,
    ]);
    if (adesso == laLingua) return;
    setState(() => laLingua = adesso);
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'GdAHome',
      debugShowCheckedModeBanner: false,
      theme: temaChiaro(),
      darkTheme: temaScuro(),
      /* La lingua: la stessa che hanno scelto le nostre frasi, e non una che
       * Flutter si ricava da se'. Se le due divergessero si vedrebbe un'app
       * italiana col menu «Paste» dentro le sue caselle. */
      locale: Locale(laLingua.codice),
      supportedLocales: [
        for (final quale in Lingua.values) Locale(quale.codice),
      ],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      /* Il fondo sta qui, sotto tutte le schermate e una volta sola: se
       * lo mettesse ogni pagina, gli aloni ripartirebbero da capo a ogni
       * cambio di pagina, e sarebbe un lampo invece di un cielo. */
      builder: (context, schermata) => AggiornamentoObbligatorio(
        /* Sopra tutto, anche sopra il velo del lucchetto: un'app troppo
         * vecchia non si apre, e non c'e' niente da riconoscere. */
        child: SopraTutto(
          velo: _velo,
          child: SfondoVivo(child: schermata ?? const SizedBox.shrink()),
        ),
      ),
      home: Portone(
        cassaforte: widget.cassaforte,
        collegamento: widget.collegamento,
        plancia: widget.plancia,
        impostazioni: widget.impostazioni,
        link: widget.link,
      ),
    );
  }
}

/// Il velo del lucchetto sta **sopra il navigatore**, non dentro una pagina.
///
/// Prima stava al posto della home: copriva la home e basta. Con una pagina
/// aperta sopra — l'elenco delle case, le impostazioni, la plancia — il velo
/// si alzava sotto di lei, e la pagina restava li' a farsi guardare. Qui sta
/// sopra tutto quello che il navigatore tiene, e quando c'e' quello che sta
/// sotto non si disegna nemmeno: resta vivo, ma fuori scena, e non lo trova
/// neanche chi legge lo schermo a voce.
///
/// Il portone lo trova risalendo ([di]); dove non lo trova — una prova che
/// lo monta da solo — il velo lo disegna lui al posto della home, come prima.
class SopraTutto extends InheritedWidget {
  SopraTutto({super.key, required this.velo, required Widget child})
    : super(
        child: ValueListenableBuilder<Widget?>(
          valueListenable: velo,
          child: child,
          builder: (context, sopra, sotto) => Stack(
            fit: StackFit.expand,
            children: [
              Offstage(
                offstage: sopra != null,
                child: TickerMode(
                  enabled: sopra == null,
                  child: sotto ?? const SizedBox.shrink(),
                ),
              ),
              sopra ?? const SizedBox.shrink(),
            ],
          ),
        ),
      );

  final ValueNotifier<Widget?> velo;

  static ValueNotifier<Widget?>? di(BuildContext context) =>
      context.getInheritedWidgetOfExactType<SopraTutto>()?.velo;

  @override
  bool updateShouldNotify(SopraTutto vecchio) => velo != vecchio.velo;
}

class Portone extends StatefulWidget {
  const Portone({
    super.key,
    this.cassaforte,
    this.collegamento,
    this.plancia,
    this.impostazioni,
    this.guardia,
    this.link,
    this.attesaDelFilo = attesaDelFiloAllAvvio,
  });

  final Cassaforte? cassaforte;
  final Collegamento? collegamento;
  final FabbricaDellaPlancia? plancia;
  final Impostazioni? impostazioni;

  /// Chi chiede il volto e l'impronta. Nelle prove se ne mette una finta.
  final LaGuardia? guardia;

  /// I link che aprono l'app: `gdahome://collega?invito=…` (`ponte/il_link.dart`).
  /// Di serie quelli del telefono; nelle prove che passano la cassaforte da
  /// fuori nessuno, se non se ne mettono di finti.
  final Stream<Uri>? link;

  /// Quanto si aspetta il filo con la casa prima di far vedere l'app
  /// comunque: vedi [attesaDelFiloAllAvvio]. Nelle prove si accorcia.
  final Duration attesaDelFilo;

  @override
  State<Portone> createState() => _PortoneState();
}

/// Quanto si aspetta, con l'app non davanti, prima di chiudere il filo.
///
/// Mezzo minuto: chi guarda un messaggio e torna, o chi cambia finestra sul
/// computer, non rifa' la strada da capo; chi mette il telefono in tasca o
/// lascia una scheda aperta dietro le altre smette di far pagare richieste a
/// nessuno.
const quantoSiAspettaPrimaDiRiposare = Duration(seconds: 30);

/// Se questo stato vuol dire che l'app **non si vede piu'**, e allora il filo
/// si puo' chiudere.
///
/// `inactive` non lo vuol dire. Su `dart:ui` e' «una finestra o una scheda che
/// non ha il fuoco», ed e' quello che succede sul web ogni volta che si tocca
/// la plancia: la plancia e' un `iframe`, il fuoco passa a lei, e la pagina
/// che la ospita lo perde pur restando davanti agli occhi di chi la sta
/// usando. Contandolo come «se n'e' andata», bastava restare mezzo minuto
/// dentro la plancia per veder comparire «sto cercando la casa»: il filo si
/// chiudeva sotto le mani di chi stava guardando, e al ritorno la plancia si
/// ricaricava da capo. Segnalato da chi la usa dal browser, il 26 settembre.
///
/// A dirlo davvero sono `hidden` e `paused` — la scheda dietro le altre,
/// l'app in tasca — e `detached`. Sul telefono non si perde niente: `dart:ui`
/// sintetizza `hidden` prima di `paused` proprio perche' chi vuole sapere
/// «e' nascosta?» scriva un ramo solo, e chi se ne va davvero ci passa in un
/// istante.
bool nonSiGuardaPiu(AppLifecycleState stato) =>
    stato == AppLifecycleState.hidden ||
    stato == AppLifecycleState.paused ||
    stato == AppLifecycleState.detached;

/* ─── Il filo con la casa, uno per tutta l'app ───────────────────────────────
 *
 * Stava dentro la schermata, e nasceva col suo albero di widget. In macchina
 * quell'albero puo' non esserci: «Android Auto tiene su il PROCESSO dell'app
 * — il servizio dell'auto gira li' dentro — ma non la parte Flutter» (sta
 * scritto in `auto/in_auto.dart`, e quel file esiste proprio per questo).
 * Quindi il servizio dell'auto accendeva il motore, il motore eseguiva
 * `main`, e il filo con la casa non lo apriva nessuno.
 *
 * Dal campo: «i dati auto arrivano solo dopo aver aperto l'app sullo
 * smartphone; e se si chiude non si vedono piu'». Era esatto, e la sveglia
 * era l'app aperta a mano: la batteria e l'autonomia che gdanav mostra in
 * macchina le riempie questo filo, e senza filo restavano quelle di prima di
 * partire.
 *
 * Adesso il filo e' uno per tutta l'app — come il navigatore, e per la stessa
 * ragione — e lo apre chi arriva prima: la home, o la macchina. Aprirlo due
 * volte non costa niente, ci pensa `apri` a non rifare un filo che gia'
 * funziona.
 */
Collegamento? _filoDiCasa;

/// Il filo con la casa dell'app. Lo crea chi lo chiede per primo.
Collegamento ilFiloConLaCasa() => _filoDiCasa ??= _conIlBigliettoPerLAuto(
  Collegamento(
    archivio: ArchivioDelleCase(const CassaforteDelSistema()),
    /* Sul pannello a muro, dove sta la plancia dall'ultima volta: la mette
     * `main_muro.dart`. Sul telefono e' vuota. */
    memoriaDellaPlancia: laMemoriaDellaPlancia,
  ),
);

/* Se la casa e' Premium, detto allo schermo dell'auto.
 *
 * In auto la casa e' Premium (`auto/la_licenza.dart`), e la licenza la sa
 * questo filo: a ogni suo cambiamento — una casa diversa, un gettone nuovo o
 * scaduto — si riscrive il biglietto che l'auto rilegge. Prima che le case si
 * siano lette non si scrive niente: «non Premium» li' vuol dire «non lo so
 * ancora», e chi ha pagato vedrebbe in macchina la pagina sbagliata per il
 * tempo di aprire l'archivio. */
Collegamento _conIlBigliettoPerLAuto(Collegamento filo) {
  final licenza = filo.licenza;
  ({bool premium, DateTime? fino})? scritto;
  /* Uno alla volta, nell'ordine. All'apertura si scriveva «non Premium» (la
   * casa in uso non si sapeva ancora) e subito dopo «Premium»: due scritture
   * insieme sullo stesso file di passaggio, e a volte restava la prima. Da li'
   * in poi l'auto diceva «serve Premium» a chi l'aveva, finche' la licenza
   * non cambiava. */
  var coda = Future<void>.value();
  void scrivi() {
    if (!licenza.conosciute) return;
    final adesso = licenza.premiumPerLAuto;
    if (adesso == scritto) return;
    scritto = adesso;
    coda = coda.then((_) async {
      final ok = await al_lauto.diciLaLicenzaAllAuto(
        premium: adesso.premium,
        fino: adesso.fino,
      );
      // Non scritto: alla prossima novita' della licenza si riprova.
      if (!ok && scritto == adesso) scritto = null;
    });
  }

  licenza.addListener(scrivi);
  scrivi();
  return filo;
}

/// Apre il filo con la casa: l'archivio, poi la casa attiva.
///
/// Sono le stesse due mosse che faceva la schermata all'avvio, tirate fuori
/// perche' a chiederle adesso sono in due — lei e il servizio dell'auto — e
/// due copie di questa sequenza si scostano al primo cambiamento.
Future<void> apriIlFiloConLaCasa([Collegamento? quale]) async {
  final filo = quale ?? ilFiloConLaCasa();
  if (!filo.archivio.aperto) await filo.archivio.apri();
  if (!filo.avviato) {
    await filo.apri();
    return;
  }
  /* Gia' avviato: se dormiva — l'app in tasca da un pezzo, e adesso si sale
   * in macchina — lo si rimette in piedi. Se era sveglio non si tocca:
   * aprire non e' bussare, e bussare a un filo che funziona vuol dire un giro
   * di richieste per niente. */
  if (filo.aRiposo) filo.sveglia();
}

class _PortoneState extends State<Portone> with WidgetsBindingObserver {
  late final Collegamento _collegamento;
  /* La guardia del telefono: nel browser e nelle prove non c'e', e allora il
   * lucchetto non si mette e l'app si apre com'e' sempre stata. */
  late final LaGuardia _guardia =
      widget.guardia ??
      (kIsWeb ? const NessunaGuardia() : LaGuardiaDelTelefono());
  late final FabbricaDellaPlancia _plancia =
      widget.plancia ?? FabbricaDellaPlancia();
  late final Impostazioni _impostazioni =
      widget.impostazioni ??
      Impostazioni(
        sulTelefono: !kIsWeb,
        android: !kIsWeb && defaultTargetPlatform == TargetPlatform.android,
      );
  bool _pronto = false;
  StreamSubscription<void>? _ascolto;

  /* ─── Il lucchetto (#54) ───────────────────────────────────────────────── */

  /// Il velo e' su: finche' non si passa, l'app non c'e'.
  bool _chiuso = false;

  /// Il velo e' su perche' l'app non e' davanti: senza chiedere niente, e
  /// solo col lucchetto acceso. E' quello che si vede nell'elenco delle app
  /// recenti, al posto della casa.
  bool _coperto = false;

  /// Dove si alza il velo, se c'e' chi lo disegna sopra il navigatore.
  ValueNotifier<Widget?>? _sopra;

  /// Se il velo e' su, per la home: i tasti delle notifiche aspettano che
  /// scenda (`notifiche/dietro_il_velo.dart`).
  final _veloSu = ValueNotifier<bool>(false);

  /// Le impostazioni lette dal disco: il lucchetto si decide su di loro.
  late final Future<void> _caricate;
  StreamSubscription<void>? _ascoltoDelleImpostazioni;

  /// Con cosa questo telefono puo' rispondere, adesso.
  Set<ComeRiconosce> _conCosa = const {};

  /// Il telefono non sa proprio rispondere: allora non si propone «Riprova»,
  /// che non porterebbe da nessuna parte.
  bool _nonSaFarlo = false;

  /// Quando l'app e' stata lasciata. `null` finche' non se ne va.
  DateTime? _lasciataIl;

  /* Da quando l'app non si guarda piu', per il filo: [_lasciataIl] e' del
   * lucchetto, e lui la azzera a modo suo. */
  DateTime? _andataViaIl;

  /// L'app e' stata chiusa (`detached`) e il motore e' rimasto acceso: la
  /// versione col navigatore in auto lo tiene acceso apposta, per l'auto.
  /// Riaprirla, per chi guarda, e' un'apertura, e il lucchetto «all'avvio»
  /// chiede come all'apertura (vedi [_seSiRichiude]).
  bool _chiusa = false;

  /// Una domanda per volta: il sistema ne tiene aperta una sola, e chiederne
  /// due vuol dire la seconda che fallisce da sola.
  bool _staChiedendo = false;

  /// La domanda dell'apertura, rimandata perche' l'app era partita senza
  /// nessuno davanti (vedi [_chiedi]): si fa al primo ritorno.
  bool _domandaRimandata = false;

  /* ─── I link (`ponte/il_link.dart`) ──────────────────────────────────── */

  StreamSubscription<Uri>? _ascoltoDeiLink;

  /// I link arrivati prima che si sapesse se c'e' il lucchetto: aspettano
  /// [_pronto], e poi il velo come tutti.
  final _linkPrimaDelPronto = <LinkLetto>[];

  /// Un link col velo su aspetta che chi tiene il telefono si faccia
  /// riconoscere, come i tasti delle notifiche: chi trova il telefono
  /// bloccato non collega una casa da un link.
  late final DietroIlVelo<LinkLetto> _linkDietroIlVelo = DietroIlVelo(
    _veloSu,
    (letto) => WidgetsBinding.instance
      ..addPostFrameCallback((_) => unawaited(_apriIlLink(letto)))
      ..scheduleFrame(),
  );

  /// La pagina aperta dall'ultimo link: un secondo link la sostituisce.
  Route<void>? _paginaDelLink;
  /* Se l'app non torna davanti entro questo tempo, il filo si chiude. */
  Timer? _seNonTorna;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    Misure.io.accendi();
    /* La stessa guardia per i tasti delle notifiche che la chiedono
     * («Disinserisci» di «Stai entrando»). */
    guardiaDeiTasti = _guardia;
    /* Gia' lette da `main`, di solito: allora non si rileggono, e il
     * lucchetto si decide subito. */
    _caricate = _impostazioni.caricate
        ? Future<void>.value()
        : _impostazioni.carica();
    _ascoltoDelleImpostazioni = _impostazioni.cambiamenti.listen(
      (_) => unawaited(_laFinestra()),
    );
    navigatore.inMacchina.addListener(_inMacchinaECambiato);
    /* Quello dell'app, che in macchina puo' essere gia' aperto. Con una
     * cassaforte messa da fuori invece se ne fa uno suo: e' una prova, e una
     * prova non deve trovarsi in mano il filo di un'altra. */
    _collegamento =
        widget.collegamento ??
        (widget.cassaforte != null
            ? Collegamento(archivio: ArchivioDelleCase(widget.cassaforte!))
            : ilFiloConLaCasa());
    /* Le notifiche della casa: solo sul telefono vero, e non nelle prove
     * (che passano la cassaforte da fuori). Senza i file di Firebase non si
     * accende niente, e l'app va come sempre. */
    if (!kIsWeb && widget.cassaforte == null && Postino.istanza == null) {
      unawaited(Postino(collegamento: _collegamento).accendi());
    }
    /* La salute dal telefono: manda le misure scelte quando il filo si apre,
     * e ogni quarto d'ora con l'app aperta. Spenta finche' non la si accende
     * dalla pagina «Salute»: senza, non legge niente e non chiede niente. */
    if (laSaluteCe && widget.cassaforte == null) {
      /* Lo stesso della sveglia ad app chiusa (`postinoDellaSaluteDellApp`):
       * se l'app l'ha svegliata Salute, c'e' gia'. */
      postinoDellaSaluteDellApp()
        ..sbloccata = () {
          final licenza = _collegamento.licenza;
          return !licenza.controlliAccesi || licenza.premium;
        }
        ..segui(() => _collegamento.filo, _collegamento.cambiamenti);
    }
    /* I link si ascoltano subito, perche' quello con cui l'app si e' aperta
     * arriva adesso; li si apre quando l'app e' pronta. */
    final link =
        widget.link ??
        (widget.cassaforte == null && widget.collegamento == null
            ? linkDelTelefono()
            : null);
    _ascoltoDeiLink = link?.listen(_arrivaUnLink, onError: (Object _) {});
    _accendi();
  }

  void _arrivaUnLink(Uri link) {
    final letto = leggiIlLink(link);
    if (letto == null) return;
    if (!_pronto) {
      _linkPrimaDelPronto.add(letto);
      return;
    }
    _linkDietroIlVelo.arriva(letto);
  }

  /// Apre quello che un link ha portato, a velo giu'.
  ///
  /// Un invito apre «Aggiungi una casa» col foglio «Collegare questa
  /// casa?»: senza case e' il benvenuto, con le case e' la stessa pagina di
  /// «Le tue case › Aggiungi». Il lucchetto Premium di quella non vale qui
  /// per la casa che c'e' gia' (vedi `AggiungiCasa.soloCaseGiaNote`).
  Future<void> _apriIlLink(LinkLetto letto) async {
    if (!mounted) return;
    switch (letto) {
      case LinkIllegibile(:final spiegazione):
        /* Un link nostro che non si legge: lo si dice, e basta. */
        ScaffoldMessenger.maybeOf(context)
            ?.showSnackBar(SnackBar(content: Text(spiegazione)));
      case InvitoDalLink(:final invito):
        await _collegaDalLink(invito);
      case ApriLAntifurto():
        await _apriLAntifurto();
      case RitornoDaWhoop(:final link):
        /* Il collegamento WHOOP controlla lo `state`: un ritorno che non
         * ha chiesto lui non collega niente. */
        final esito = await whoopDellApp().ritorno(link);
        if (!mounted) return;
        ScaffoldMessenger.maybeOf(context)
            ?.showSnackBar(SnackBar(content: Text(esito.spiegazione)));
    }
  }

  /// La pagina «Antifurto», dalla piastrella, dalla scorciatoia o dal
  /// comando dell'iPhone. Senza nessuna casa, non c'e' niente da aprire.
  Future<void> _apriLAntifurto() async {
    if (_collegamento.casa == null) return;
    final pagine = Navigator.of(context);
    final prima = _paginaDelLink;
    if (prima != null && prima.isActive) {
      pagine.popUntil((una) => identical(una, prima));
      pagine.pop();
    }
    final pagina = MaterialPageRoute<void>(
      builder: (_) => SchermataDellAntifurto(
        casa: LaCasaDelCollegamento(_collegamento),
        guardia: _guardia,
      ),
    );
    _paginaDelLink = pagina;
    await pagine.push(pagina);
    if (identical(_paginaDelLink, pagina)) _paginaDelLink = null;
  }

  Future<void> _collegaDalLink(Invito invito) async {
    final pagine = Navigator.of(context);
    /* Un link nuovo vuol dire un codice nuovo: quello di prima, se la sua
     * pagina e' ancora aperta (col suo foglio sopra), non vale piu'. */
    final prima = _paginaDelLink;
    if (prima != null && prima.isActive) {
      pagine.popUntil((una) => identical(una, prima));
      pagine.pop();
    }
    final archivio = _collegamento.archivio;
    late final MaterialPageRoute<void> pagina;
    /* Si chiude questa pagina, e solo lei: se un link nuovo l'ha gia' tolta,
     * il suo «no» o il suo abbinamento finito non chiudono quella dopo. */
    void chiudi() {
      if (!pagina.isActive) return;
      if (pagina.isCurrent) {
        pagine.pop();
      } else {
        pagine.removeRoute(pagina);
      }
    }

    pagina = MaterialPageRoute<void>(
      builder: (_) => AggiungiCasa(
        centralino: centralinoDiDifetto,
        archivio: archivio,
        invitoDaUnLink: invito,
        soloCaseGiaNote:
            !archivio.vuoto && !_collegamento.licenza.siPuoAggiungereUnaCasa,
        quandoRinuncia: chiudi,
        quandoFatto: (_) async {
          chiudi();
          await _collegamento.apri();
        },
      ),
    );
    _paginaDelLink = pagina;
    await pagine.push(pagina);
    if (identical(_paginaDelLink, pagina)) _paginaDelLink = null;
    if (mounted) setState(() {});
  }

  /* Quando l'app torna in primo piano il filo si controlla subito: un
   * telefono messo in tasca ha quasi sempre un socket morto in mano, e
   * aspettare che se ne accorga il battito voleva dire una plancia ferma per
   * un paio di minuti.
   *
   * E quando l'app se ne va, dopo un po' il filo si chiude. Non per la
   * batteria: per le **richieste**. Da fuori casa ogni messaggio passa dal
   * centralino, dove e' una richiesta contata — centomila al giorno sul piano
   * gratuito — e la casa continuava a mandare i suoi cinque eventi al secondo
   * anche con l'app in tasca e con la scheda del browser nascosta dietro le
   * altre. Una scheda dimenticata aperta si mangiava la giornata di tutti.
   *
   * Non subito, pero': chi guarda un messaggio e torna dopo due secondi non
   * deve rifare la strada da capo. */
  @override
  void didChangeMetrics() {
    /* Un pieghevole che si apre, una rotazione: Android rimette le barre. */
    unawaited(loSchermoRimetti());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState stato) {
    if (stato == AppLifecycleState.resumed) {
      /* Davanti, e ancora l'attesa dell'avvio: nel registro, con l'ultimo
       * passo fatto. E' la riga da cercare quando l'app «resta sul logo». */
      if (!_pronto) {
        DiarioDellAvvio.io.passo(
          'davanti, ma il portone non è pronto (ultimo passo: '
          '${DiarioDellAvvio.io.ultimo})',
        );
      }
      unawaited(loSchermoRimetti());
      _seNonTorna?.cancel();
      _seNonTorna = null;
      /* Via da piu' di quanto si aspetta prima di riposare, ma il conto non
       * e' scattato: Android congela l'app, e un timer congelato non suona.
       * Il filo di prima e' quasi sempre morto, e svegliarlo vuol dire
       * aspettare che lo dica: si rifa' subito, come se avesse riposato. */
      final via = _andataViaIl;
      _andataViaIl = null;
      final daRifare =
          via != null &&
          DateTime.now().difference(via) > quantoSiAspettaPrimaDiRiposare &&
          !navigatore.inMacchina.value &&
          !_collegamento.aRiposo;
      if (daRifare) {
        unawaited(_collegamento.apri(forza: true));
      } else {
        _collegamento.sveglia();
      }
      final riaperta = _chiusa;
      _chiusa = false;
      if (_domandaRimandata) {
        _domandaRimandata = false;
        if (_chiuso) unawaited(_chiedi());
      }
      /* Tornata davanti: la salute, se e' ora (partita da sola non mandava:
       * vedi `PostinoDellaSalute.davanti`). */
      final salute = PostinoDellaSalute.istanza;
      if (salute != null) unawaited(salute.forseManda(_collegamento.filo));
      unawaited(_seSiRichiude(riaperta: riaperta));
      return;
    }
    if (stato == AppLifecycleState.detached) _chiusa = true;
    /* Col lucchetto acceso, il velo si mette **appena** l'app smette di
     * essere davanti — non al ritorno. Al ritorno sarebbe tardi: il sistema
     * ha gia' fatto l'istantanea per l'elenco delle app recenti, e dentro
     * c'era la casa. Si toglie tornando, se non c'e' niente da chiedere. */
    if (_lucchettoInUso && !_coperto && stato != AppLifecycleState.detached) {
      _cambiaIlVelo(() => _coperto = true);
    }
    /* «Non ha il fuoco» non vuol dire «non si sta guardando»: vedi
     * [nonSiGuardaPiu]. Il velo qui sopra si mette lo stesso — e' per
     * l'istantanea nell'elenco delle app recenti, che il sistema fa anche per
     * una telefonata — ma il filo non si tocca, e nemmeno l'ora in cui l'app
     * e' stata lasciata. */
    if (!nonSiGuardaPiu(stato)) return;
    /* Da quando e' stata lasciata: il lucchetto al ritorno si chiude solo se
     * e' passato piu' di un minuto, e senza quest'ora non si saprebbe. Si
     * segna la prima volta che se ne va e non a ogni scossone: `hidden` e
     * `paused` arrivano tutt'e due, e riscriverla vorrebbe dire un conto che
     * riparte da zero mentre il telefono e' gia' in tasca. */
    _lasciataIl ??= DateTime.now();
    _andataViaIl ??= DateTime.now();
    _seNonTorna ??= Timer(quantoSiAspettaPrimaDiRiposare, () {
      _seNonTorna = null;
      /* In macchina no: vedi [_inMacchinaECambiato]. Si guarda adesso e non
       * quando si e' partito il conto, perche' in quel minuto si puo' essere
       * saliti in macchina. */
      if (navigatore.inMacchina.value) return;
      unawaited(_collegamento.riposa());
    });
  }

  /* Saliti in macchina, il filo si sveglia; scesi, torna a riposare.
   *
   * Dal campo, con la foto dello schermo dell'auto: «i dati batteria non si
   * aggiornano fino a che non apro app dal cellulare». La batteria che gdanav
   * mostra in macchina la prende dalla sezione Auto della plancia, e quella
   * la riempie questo filo. Il filo pero' si chiude da solo dopo qualche
   * minuto che l'app non si guarda — e col telefono in tasca e Android Auto
   * acceso l'app non si guarda mai. Da li' il numero restava quello di prima
   * di partire, e aprire l'app sul telefono lo faceva tornare vivo: era la
   * sveglia, non un caso.
   *
   * Il risparmio di richieste al centralino resta dov'era: in macchina ci si
   * sta un'ora, non una notte, ed e' l'unico momento in cui quel dato lo sta
   * guardando davvero qualcuno. */
  void _inMacchinaECambiato() {
    if (navigatore.inMacchina.value) {
      _seNonTorna?.cancel();
      _seNonTorna = null;
      _collegamento.sveglia();
      return;
    }
    /* Scesi dalla macchina con l'app ancora in tasca: il conto alla rovescia
     * riparte da adesso, come se l'app fosse stata appena lasciata. */
    if (!nonSiGuardaPiu(
      WidgetsBinding.instance.lifecycleState ?? AppLifecycleState.resumed,
    )) {
      return;
    }
    _seNonTorna ??= Timer(quantoSiAspettaPrimaDiRiposare, () {
      _seNonTorna = null;
      if (navigatore.inMacchina.value) return;
      unawaited(_collegamento.riposa());
    });
  }

  /* ─── Il lucchetto ─────────────────────────────────────────────────────── */

  /// Se il lucchetto chiude qualcosa quando si entra o si torna: e' allora
  /// che l'app, lasciata, si copre.
  bool get _lucchettoInUso {
    final lucchetto = _impostazioni.lucchetto;
    return lucchetto.acceso && (lucchetto.allAvvio || lucchetto.alRitorno);
  }

  /// La finestra riservata finche' il lucchetto e' in uso (vedi
  /// `la_finestra.dart`).
  bool? _riservata;
  Future<void> _laFinestra() async {
    final adesso = _lucchettoInUso;
    if (adesso == _riservata) return;
    _riservata = adesso;
    await finestraRiservata(adesso);
  }

  /// «Di chi e' questo telefono?», una volta: il foglio si chiude con «Più
  /// tardi», e la risposta va alla casa (`Collegamento.rispostoDiChiE`).
  bool _foglioDiChiE = false;
  Future<void> _chiediDiChiE() async {
    if (_foglioDiChiE || !mounted) return;
    _foglioDiChiE = true;
    try {
      final iniziale = await _collegamento.archivio.proprietario();
      if (!mounted) return;
      final detto = await chiediDiChiE(context, iniziale: iniziale);
      await _collegamento.rispostoDiChiE(detto);
    } catch (_) {
      /* Il foglio non si e' potuto aprire: si richiedera' alla prossima. */
    } finally {
      _foglioDiChiE = false;
    }
  }

  /// Un cambiamento del velo: lo stato, e subito dopo chi lo disegna. Nello
  /// stesso giro, perche' fra le due cose non passi un fotogramma con la
  /// casa scoperta.
  void _cambiaIlVelo(VoidCallback cosa) {
    setState(cosa);
    _mostraIlVelo();
  }

  void _mostraIlVelo() {
    _veloSu.value = _chiuso || _coperto;
    final sopra = _sopra;
    if (sopra == null) return;
    sopra.value = (_chiuso || _coperto) && _pronto ? _ilVelo() : null;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sopra ??= SopraTutto.di(context);
  }

  /// Quello che si vede quando il velo e' su.
  Widget _ilVelo() {
    if (!_chiuso) {
      /* Solo coperta: nessuna domanda, e niente da leggere. */
      return const Scaffold(body: SizedBox.expand());
    }
    return Scaffold(
      body: IlVeloDelRiconoscimento(
        conCosa: _conCosa,
        casa: _collegamento.casa?.nome ?? '',
        nonSaFarlo: _nonSaFarlo,
        quandoRiprova: _nonSaFarlo
            ? () => _cambiaIlVelo(() => _chiuso = false)
            : () => unawaited(_chiedi()),
      ),
    );
  }

  /// Il lucchetto all'apertura dell'app: se va chiesto, e con che cosa.
  ///
  /// Si decide **prima** di mostrare qualunque cosa: prima la home si
  /// disegnava, e il velo arrivava un attimo dopo — il tempo di chiedere al
  /// telefono cosa sa fare — con la casa gia' a schermo.
  Future<Set<ComeRiconosce>?> _daChiedereAllApertura() async {
    if (!_impostazioni.lucchetto.allAvvio) return null;
    final sa = await _guardia.cosaSaFare();
    if (!siDeveChiedere(_impostazioni.lucchetto, sa)) return null;
    return conCosaSiChiede(_impostazioni.lucchetto, sa);
  }

  /// E tornandoci, se e' stata lasciata abbastanza a lungo.
  ///
  /// Il velo che copriva l'app mentre era via si toglie **qui**, a decisione
  /// presa, e non appena l'app torna: nel mezzo — il tempo di chiedere al
  /// telefono cosa sa fare — la casa resterebbe scoperta.
  ///
  /// [riaperta]: l'app era stata chiusa, e si e' riaperta sul motore rimasto
  /// acceso. Prima un motore cosi' non c'era — ogni apertura ne accendeva uno
  /// e ripassava da [_daChiedereAllApertura] — e il lucchetto «all'avvio»
  /// deve chiedere lo stesso.
  Future<void> _seSiRichiude({bool riaperta = false}) async {
    final lasciata = _lasciataIl;
    _lasciataIl = null;
    Set<ComeRiconosce>? conCosa;
    if (riaperta && !_chiuso) {
      conCosa = await _daChiedereAllApertura();
      if (!mounted) return;
    }
    if (conCosa == null &&
        lasciata != null &&
        !_chiuso &&
        _impostazioni.lucchetto.alRitorno) {
      final sa = await _guardia.cosaSaFare();
      if (!mounted) return;
      final quanto = DateTime.now().difference(lasciata);
      if (siDeveChiedere(_impostazioni.lucchetto, sa, lasciataDa: quanto)) {
        conCosa = conCosaSiChiede(_impostazioni.lucchetto, sa);
      }
    }
    if (!mounted) return;
    final daChiedere = conCosa;
    _cambiaIlVelo(() {
      _coperto = false;
      if (daChiedere != null) {
        _chiuso = true;
        _conCosa = daChiedere;
      }
    });
    if (daChiedere != null) await _chiedi();
  }

  /// Chiede, e apre se si passa.
  Future<void> _chiedi() async {
    if (_staChiedendo) return;
    /* Un'app partita senza nessuno davanti — l'ha svegliata Salute per
     * mandare le misure (`salute/ad_app_chiusa.dart`), o CarPlay — non ha
     * nessuno da riconoscere: il volto chiesto adesso fallirebbe, e il velo
     * direbbe «non sa farlo» con «Entra lo stesso» a chi apre dopo. La
     * domanda si fa quando l'app torna davanti; intanto il velo resta su. */
    _staChiedendo = true;
    try {
      final stato = WidgetsBinding.instance.lifecycleState;
      final via =
          stato == AppLifecycleState.paused ||
          stato == AppLifecycleState.hidden ||
          stato == AppLifecycleState.detached ||
          (stato != AppLifecycleState.resumed && !await siStaDavanti());
      if (via) {
        _domandaRimandata = true;
        return;
      }
      final andata = await _guardia.chiedi(perche: perche(null));
      if (!mounted) return;
      _cambiaIlVelo(() {
        /* «Non sa farlo» apre lo stesso, e non e' clemenza: e' che un'app che
         * non si apre piu' si cura disinstallandola, e con lei se ne va
         * l'abbinamento. Il velo resta con scritto cosa e' successo finche'
         * chi guarda non preme «Entra lo stesso». */
        if (andata == ComeEAndata.si) _chiuso = false;
        _nonSaFarlo = andata == ComeEAndata.nonSaFarlo;
      });
    } finally {
      _staChiedendo = false;
    }
  }

  Future<void> _accendi() async {
    /* Una volta sola. Da li' in poi il collegamento si gestisce da solo — si
     * riconnette, cambia approdo, cambia casa — e riavviarlo a ogni
     * ricostruzione vorrebbe dire buttare giu' il filo ogni volta che gira lo
     * schermo. E se in macchina l'ha gia' aperto il servizio dell'auto, qui
     * non si rifa' niente.
     *
     * **Con un tetto, e senza lasciar salire gli errori.** Qui c'era un
     * `await` e basta, e «pronto» arrivava solo dopo: la cassaforte, la
     * licenza, la casa da trovare, la plancia da chiedere. Se una di quelle
     * cose lanciava, «pronto» non arrivava piu'; se una non rispondeva, lo
     * stesso. E questa funzione gira **una volta per motore**: nella
     * versione col navigatore in auto il motore resta acceso fra
     * un'apertura e l'altra (lo tiene Android Auto, e il processo con lui),
     * quindi ogni apertura ritrovava la stessa attesa ferma — il marchio sul
     * fondo scuro — fino a un riavvio del telefono. Adesso il filo si
     * aspetta al piu' [Portone.attesaDelFilo]; dopo, l'app si fa vedere, e
     * lo stato della casa lo dice la home, che si aggiorna da sola. */
    final diario = DiarioDellAvvio.io;
    diario.passo('portone: apro il filo');
    final esito = await aspettaAlPiu(
      () => _ilFiloOLaPlanciaRicordata(),
      widget.attesaDelFilo,
      seFallisce: (errore) => diario.passo('portone: il filo, $errore'),
    );
    diario.passo(
      _collegamento.pannelloRicordato && !_collegamento.dentro
          ? 'portone: la plancia ricordata, il filo arriva'
          : 'portone: il filo, ${esito.nome}',
    );
    /* L'elenco delle case pero' si aspetta: e' sul telefono, e senza averlo
     * letto la home direbbe «aggiungi una casa» a chi una casa ce l'ha — e
     * un abbinamento fatto da li' riscriverebbe l'archivio. Si riprova, con
     * calma, finche' non si legge; ogni giro finisce nel diario. */
    var pausa = const Duration(seconds: 2);
    while (!_collegamento.archivio.aperto) {
      diario.passo('portone: le case non si leggono ancora');
      await Future<void>.delayed(pausa);
      if (!mounted) return;
      if (pausa < const Duration(seconds: 30)) pausa *= 2;
      await aspettaAlPiu(
        () => apriIlFiloConLaCasa(_collegamento),
        widget.attesaDelFilo,
        seFallisce: (errore) => diario.passo('portone: le case, $errore'),
      );
      if (!mounted) return;
    }
    /* L'installazione nuova: nessuna casa, e nessuna versione delle novita'
     * scritta. Si segna questa e basta — chi ha appena scaricato l'app non
     * deve trovarsi davanti «Novità della versione…» di un'app che non ha mai
     * visto (`schermate/novita.dart`). Chi una casa ce l'ha e la versione no
     * arriva da prima della scheda, e le novita' le vede. Si guarda adesso,
     * prima del benvenuto: dopo l'abbinamento una casa c'e', e sembrerebbe un
     * aggiornamento. */
    final primaVolta = _collegamento.archivio.vuoto;
    void segnaLaPrimaVolta() => unawaited(
      LeNovitaDellApp(impostazioni: _impostazioni)
          .seEAppenaArrivata(primaVolta: primaVolta),
    );
    if (_impostazioni.caricate) {
      segnaLaPrimaVolta();
    } else {
      unawaited(_caricate.then((_) => segnaLaPrimaVolta()));
    }
    /* Il lucchetto si decide su quello che c'e' scritto nelle impostazioni,
     * che `main` ha gia' letto dal disco. E si decide **insieme** a «pronto»,
     * nello stesso giro: la home non si disegna nemmeno una volta prima di
     * sapere se va coperta. */
    final conCosa = await _daChiedereAllApertura();
    if (!mounted) return;
    unawaited(_laFinestra());
    diario.passo('portone: pronto');
    _cambiaIlVelo(() {
      _pronto = true;
      if (conCosa != null) {
        _chiuso = true;
        _conCosa = conCosa;
      }
    });
    if (conCosa != null) unawaited(_chiedi());
    /* I link arrivati intanto: adesso il velo si sa, e aspettano lui. */
    final arrivati = [..._linkPrimaDelPronto];
    _linkPrimaDelPronto.clear();
    arrivati.forEach(_linkDietroIlVelo.arriva);
    /* Le impostazioni non c'erano ancora — le legge `main`, e qui si arriva
     * senza solo dove l'app la monta qualcun altro, come le prove: si e'
     * aperto con quello che c'era, e quando arrivano si decide di nuovo. */
    if (!_impostazioni.caricate) {
      unawaited(
        _caricate.then((_) async {
          if (!mounted || _chiuso) return;
          unawaited(_laFinestra());
          final tardi = await _daChiedereAllApertura();
          if (!mounted || tardi == null || _chiuso) return;
          _cambiaIlVelo(() {
            _chiuso = true;
            _conCosa = tardi;
          });
          await _chiedi();
        }),
      );
    }
    /* Solo i cambiamenti del collegamento — la casa, lo stato, l'approdo —
     * non quelli delle entita': quelli arrivano decine di volte al secondo,
     * e da qui si ridisegna tutta l'app. */
    /* Il negozio, dove si compra: nell'app vera, sul telefono, e solo quando
     * c'e' qualcosa da vendere (la chiave delle licenze scritta). Si mette in
     * ascolto subito, perche' un acquisto finito ad app chiusa arriva adesso,
     * e la sua ricevuta deve andare alla casa. */
    if (widget.collegamento == null &&
        _collegamento.licenza.siVende &&
        acquistiDellApp == null) {
      final negozio = negozioDelTelefono();
      if (negozio != null) {
        acquistiDellApp = GestoreDegliAcquisti(
          negozio: negozio,
          porta: _collegamento.mandaLaRicevuta,
          casa: () => _collegamento.casa?.casaAlCentralino,
        );
        unawaited(acquistiDellApp!.avvia());
      }
    }
    _ascolto = _collegamento.cambiamenti.listen((_) {
      if (mounted) _cambiaIlVelo(() {});
      /* Chi si era abbinato prima che l'app chiedesse di chi e' il telefono
       * se lo vede chiedere una volta, adesso che la casa c'e'. */
      if (_collegamento.vuoleSapereDiChiE) unawaited(_chiediDiChiE());
      /* Una ricevuta rimasta indietro parte appena la casa c'e'. */
      if (_collegamento.comeVa == ComeVa.aperta) {
        unawaited(acquistiDellApp?.riprova());
      }
    });
  }

  /* Il filo con la casa — o, sul pannello a muro, la plancia dell'ultima
   * volta: chi arriva prima.
   *
   * «NSPanel ci mette 56 secondi per riavviarsi.» Qui il pannello restava
   * fermo sull'attesa finche' il filo non era dentro, e solo dopo si
   * accendeva il servitore e cominciava la pagina: secondi in fila, per una
   * pagina i cui file stanno gia' sul disco. Con la plancia ricordata
   * (`plancia/memoria_della_plancia.dart`) l'app si fa vedere appena le case
   * sono lette, la pagina parte, e il filo si apre intanto. Quando arriva,
   * la pagina si rifa' una volta — com'e' sempre stato per una pagina aperta
   * prima della casa (`plancia_vera.dart`) — col servitore gia' acceso e il
   * riquadro gia' in piedi; fino ad allora resta sotto l'attesa del muro.
   *
   * Senza memoria — il telefono, o un pannello alla sua prima accensione —
   * la seconda attesa non finisce mai, ed e' tutto com'era. */
  Future<void> _ilFiloOLaPlanciaRicordata() {
    if (_collegamento.memoriaDellaPlancia == null) {
      return apriIlFiloConLaCasa(_collegamento);
    }
    /* Prima ci si mette in ascolto e poi si apre: un avviso dato prima che
     * qualcuno ascolti e' un avviso perso. */
    final ricordata = Completer<void>();
    final ascolto = _collegamento.cambiamenti.listen((_) {
      if (_collegamento.pannelloRicordato && !ricordata.isCompleted) {
        ricordata.complete();
      }
    });
    final filo = apriIlFiloConLaCasa(_collegamento);
    return Future.any<void>([filo, ricordata.future])
        .whenComplete(ascolto.cancel);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _seNonTorna?.cancel();
    _ascolto?.cancel();
    _ascoltoDelleImpostazioni?.cancel();
    _ascoltoDeiLink?.cancel();
    _linkDietroIlVelo.chiudi();
    navigatore.inMacchina.removeListener(_inMacchinaECambiato);
    _veloSu.dispose();
    /* Il velo e' di questo portone: andandosene, non resta a coprire. */
    final sopra = _sopra;
    if (sopra != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) => sopra.value = null);
    }
    Misure.io.spegni();
    /* Il quarto d'ora della salute: con l'app che se ne va, si ferma. Il
     * postino resta: la sveglia ad app chiusa lo usa ancora. */
    PostinoDellaSalute.istanza?.ferma();
    _impostazioni.chiudi();
    /* Il filo dell'app non si chiude se la macchina lo sta usando: lo schermo
     * dell'auto resta acceso quando l'app sul telefono se ne va, ed e'
     * proprio allora che quei dati servono. Quello di una prova invece e'
     * suo, e si chiude sempre. */
    if (!identical(_collegamento, _filoDiCasa) ||
        !navigatore.inMacchina.value) {
      _collegamento.chiudi();
    }
    super.dispose();
  }

  Future<void> _aggiungiUnaCasa() async {
    /* La seconda casa e' di gdahome Premium: basta che lo sia una di quelle
     * che ci sono. */
    if (!_collegamento.licenza.siPuoAggiungereUnaCasa) {
      await apriLaPaginaPremium(
        context,
        _collegamento,
        perche: PerchePremium.unAltraCasa,
      );
      return;
    }
    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (contesto) => AggiungiCasa(
          centralino: centralinoDiDifetto,
          archivio: _collegamento.archivio,
          quandoFatto: (_) async {
            Navigator.of(contesto).pop();
            await _collegamento.apri();
          },
        ),
      ),
    );
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    if (!_pronto) {
      /* La prima attesa e' gia' quella della plancia: la stessa che
       * continua dopo, nello stesso punto e con lo stesso tempo, sul fondo
       * della schermata d'avvio del sistema (schermate/caricamento.dart). */
      return Scaffold(
        body: CaricamentoDellaPlancia(
          inFondo: MediaQuery.viewPaddingOf(context).bottom,
          nome: _collegamento.casa?.nome,
        ),
      );
    }
    /* Il velo sta **sopra** tutto, e non dentro una schermata: sotto non ci
     * deve essere niente da vedere — non l'elenco delle case, non il nome
     * della casa aperta, non una plancia che intanto si carica. Lo disegna
     * [SopraTutto], sopra il navigatore, e quello che sta sotto — la home,
     * e le pagine aperte sopra di lei — resta vivo ma non si disegna: cosi'
     * tornando la plancia e' ancora li', e non si ricarica. Qui il velo si
     * disegna solo dove [SopraTutto] non c'e', al posto della home. */
    if ((_chiuso || _coperto) && _sopra == null) return _ilVelo();
    if (_collegamento.archivio.vuoto) {
      return AggiungiCasa(
        centralino: centralinoDiDifetto,
        archivio: _collegamento.archivio,
        quandoFatto: (_) => _collegamento.apri(),
      );
    }
    return Home(
      collegamento: _collegamento,
      plancia: _plancia,
      impostazioni: _impostazioni,
      guardia: _guardia,
      veloSu: _veloSu,
      davanti: appDavanti,
      vaiAlleCase: () async {
        await Navigator.of(context).push<void>(
          MaterialPageRoute(
            builder: (_) => LeCase(
              collegamento: _collegamento,
              aggiungiUnaCasa: _aggiungiUnaCasa,
              impostazioni: _impostazioni,
              guardia: _guardia,
            ),
          ),
        );
        if (mounted) setState(() {});
      },
    );
  }
}
