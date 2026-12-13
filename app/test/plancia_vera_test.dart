/// Le prove della schermata della plancia: quando la pagina resta, e quando
/// si rifa'.
///
/// La pagina e' un WebView, e un WebView rifatto e' la plancia che si
/// riapre da capo: la pagina, i moduli, la configurazione, il velo. Qui il
/// WebView non c'e' — c'e' un riquadro finto che conta quante volte nasce e
/// quante muore — e quello che si prova e' quante volte lo si butta via.
///
/// Come in `portone_test.dart`, tutto quello che tocca la rete sta dentro
/// `runAsync`: il ponte finto e il filo vogliono il tempo vero.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/casa/dispensa/dispensa.dart';
import 'package:gdahome/casa/impostazioni.dart';
import 'package:gdahome/muro/sul_muro.dart';
import 'package:gdahome/plancia/memoria_della_plancia.dart';
import 'package:gdahome/plancia/pannello.dart';
import 'package:gdahome/plancia/servitore_qui/qui.dart';
import 'package:gdahome/ponte/filo.dart';
import 'package:gdahome/ponte/sonda.dart';
import 'package:gdahome/schermate/caricamento.dart';
import 'package:gdahome/schermate/plancia_vera.dart';
import 'package:gdahome/schermate/riquadro/nativa_segnale.dart';

import 'ponte/ponte_finto.dart';

/// L'attesa della plancia in quella fase (`schermate/caricamento.dart`).
Finder laFase(FaseDelCaricamento fase) => find.byWidgetPredicate(
  (w) => w is CaricamentoDellaPlancia && w.fase == fase,
);

/// La plancia vera, senza WebView: un servitore che non serve niente e un
/// riquadro che si conta.
class _PlanciaFinta extends FabbricaDellaPlancia {
  /// Con [daSola] il riquadro si dice caricato al primo fotogramma, come una
  /// pagina che arriva; senza, cosa dice la pagina lo decide la prova.
  _PlanciaFinta({this.daSola = true});

  final bool daSola;

  /// Quante volte e' nato un riquadro, e quante ne e' morto uno.
  int nati = 0;
  int morti = 0;

  /// Quello che la pagina direbbe: «sono finita», «mi vedo».
  VoidCallback? caricata;
  VoidCallback? siVede;
  VoidCallback? haIlVelo;

  /// Quante volte si e' detto alla pagina che il filo con la casa c'e'.
  int filoDetto = 0;

  @override
  void ilFiloCE(GlobalKey<RiquadroDellaPlanciaState> riquadro) =>
      filoDetto += 1;

  @override
  Future<ServitoreDiQuestoSistema?> servitore(
    Filo? Function() filo, {
    String lingua = 'it',
  }) async => _ServitoreFinto();

  @override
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
  }) {
    caricata = quandoCaricata;
    siVede = quandoSiVede;
    haIlVelo = quandoHaIlVelo;
    return _RiquadroFinto(
      key: chiave,
      pagina: pagina,
      fabbrica: this,
      caricata: quandoCaricata,
    );
  }
}

class _ServitoreFinto implements ServitoreDiQuestoSistema {
  @override
  Uri paginaDi(PannelloDellaPlancia pannello, {String casa = ''}) => Uri.parse(
    'http://127.0.0.1:1${pannello.percorsoDellaPagina('it')}?casa=$casa',
  );

  @override
  Uri indirizzoDi(String percorso, {Map<String, String> domande = const {}}) =>
      Uri.parse('http://127.0.0.1:1$percorso');

  @override
  Future<void> spegni() async {}

  @override
  Future<bool> rimettiInPiedi() async => false;

  @override
  set leggera(bool valore) {}

  @override
  set margini(({double alto, double basso}) quanto) {}
}

/// Un servitore che si accende quando lo dice la prova.
class _PlanciaLenta extends _PlanciaFinta {
  final acceso = Completer<ServitoreDiQuestoSistema?>();

  @override
  Future<ServitoreDiQuestoSistema?> servitore(
    Filo? Function() filo, {
    String lingua = 'it',
  }) => acceso.future;
}

/// Si dice caricato al primo fotogramma, come una pagina che arriva.
class _RiquadroFinto extends StatefulWidget {
  const _RiquadroFinto({
    super.key,
    required this.pagina,
    required this.fabbrica,
    required this.caricata,
  });
  final Uri pagina;
  final _PlanciaFinta fabbrica;
  final VoidCallback caricata;

  @override
  State<_RiquadroFinto> createState() => _RiquadroFintoState();
}

class _RiquadroFintoState extends State<_RiquadroFinto> {
  @override
  void initState() {
    super.initState();
    widget.fabbrica.nati += 1;
    if (widget.fabbrica.daSola) {
      WidgetsBinding.instance.addPostFrameCallback((_) => widget.caricata());
    }
  }

  @override
  void dispose() {
    widget.fabbrica.morti += 1;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      Center(child: Text('LA PLANCIA ${widget.pagina}'));
}

/// Aspetta, nel tempo vero, che una condizione si avveri.
Future<void> _finoA(bool Function() condizione) async {
  final fine = DateTime.now().add(const Duration(seconds: 5));
  while (!condizione()) {
    if (DateTime.now().isAfter(fine)) throw StateError('l\'attesa è scaduta');
    await Future<void>.delayed(const Duration(milliseconds: 10));
  }
}

/// La schermata, ridisegnata a ogni cambiamento del collegamento: e' quello
/// che fa il portone, che qui non c'e'.
Widget _laSchermata(
  Collegamento collegamento,
  FabbricaDellaPlancia plancia,
  Impostazioni impostazioni,
) => MaterialApp(
  home: Scaffold(
    body: StreamBuilder<void>(
      stream: collegamento.cambiamenti,
      builder: (_, _) => PlanciaVera(
        collegamento: collegamento,
        fabbrica: plancia,
        impostazioni: impostazioni,
      ),
    ),
  ),
);

void main() {
  late PonteFinto ponte;
  late Collegamento collegamento;
  late Impostazioni impostazioni;

  /// Una casa aperta, con la sua plancia gia' letta.
  Future<void> apriLaCasa(WidgetTester tester) => tester.runAsync(() async {
    ponte = await PonteFinto.alza();
    final archivio = ArchivioDelleCase(CassaforteInMemoria());
    await archivio.apri();
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: Sonda(bussa: (dove) async => dove == ponte.indirizzo.salute),
    );
    await collegamento.apri();
    await _finoA(() => collegamento.pannelloLetto);
    impostazioni = Impostazioni(
      sulTelefono: true,
      android: true,
      dispensa: DispensaInMemoria(),
    );
    await impostazioni.carica();
  });

  Future<void> chiudiLaCasa(WidgetTester tester) => tester.runAsync(() async {
    await collegamento.chiudi();
    await ponte.spegni();
  });

  testWidgets('tornando dopo il riposo del filo la pagina è la stessa, '
      'non una rifatta', (tester) async {
    /* «Tempo di caricamento app lentissimo.» Dopo mezzo minuto in tasca il
     * filo va a riposo, e al ritorno si riapre: fin qui e' giusto. Ma la
     * schermata, per il tempo di riaprirlo, non sapeva piu' dove fosse la
     * plancia: scriveva «Cerco la plancia…» al posto della pagina, e la
     * pagina — il WebView — se ne andava. Al ritorno ne nasceva un'altra, e
     * la plancia ripartiva da zero. */
    await apriLaCasa(tester);
    final plancia = _PlanciaFinta();
    await tester.pumpWidget(_laSchermata(collegamento, plancia, impostazioni));
    await tester.pump();
    await tester.pump();
    expect(find.textContaining('LA PLANCIA'), findsOneWidget);
    expect(plancia.nati, 1);

    await tester.runAsync(collegamento.riposa);
    await tester.pump();
    expect(laFase(FaseDelCaricamento.cerco), findsNothing);
    expect(find.textContaining('LA PLANCIA'), findsOneWidget);
    /* La riga che dice «sto ricollegando»: la pagina resta, coi suoi dati. */
    expect(find.byType(LinearProgressIndicator), findsOneWidget);

    await tester.runAsync(() async {
      collegamento.sveglia();
      await _finoA(
        () => collegamento.comeVa == ComeVa.aperta && collegamento.dentro,
      );
    });
    await tester.pump();
    await tester.pump();

    expect(find.textContaining('LA PLANCIA'), findsOneWidget);
    expect(plancia.morti, 0, reason: 'la pagina è stata buttata via');
    expect(plancia.nati, 1, reason: 'la pagina è stata rifatta da capo');
    expect(find.byType(LinearProgressIndicator), findsNothing);

    await chiudiLaCasa(tester);
  });

  testWidgets('tornando dalla tasca la pagina sa che il filo c\'è, e si '
      'ricollega da sé senza ricaricarsi', (tester) async {
    /* «Con l'ultimo aggiornamento quando riapro l'app resta il puntino rosso,
     * devo fare refresh della plancia.» Il pallino della plancia lo accende
     * la sua presa, che va al servitore e riceve `auth_ok` solo quando il
     * filo c'e' (`plancia/cucitura.dart`). Al rientro il filo si rifa', la
     * presa si chiude, e la pagina riprovava coi tempi suoi — fino a trenta
     * secondi — senza che nessuno le dicesse che il filo era tornato. Si
     * ricaricava a mano. Adesso glielo dice l'app, e la pagina resta quella. */
    await apriLaCasa(tester);
    final plancia = _PlanciaFinta();
    await tester.pumpWidget(_laSchermata(collegamento, plancia, impostazioni));
    await tester.pump();
    await tester.pump();
    expect(plancia.nati, 1);
    final primaDelRiposo = plancia.filoDetto;

    // In tasca: il filo va a riposo.
    await tester.runAsync(collegamento.riposa);
    await tester.pump();
    expect(plancia.filoDetto, primaDelRiposo);

    // Di nuovo davanti: il filo si riapre, e appena e' dentro la pagina lo sa.
    await tester.runAsync(() async {
      collegamento.sveglia();
      await _finoA(() => collegamento.dentro);
      await _finoA(() => plancia.filoDetto > primaDelRiposo);
    });
    await tester.pump();
    expect(plancia.filoDetto, primaDelRiposo + 1, reason: 'una volta sola');

    // E l'app che torna davanti col filo vivo glielo ridice: la pagina prova
    // la sua presa invece di fidarsi del pallino.
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.runAsync(
      () => _finoA(() => plancia.filoDetto == primaDelRiposo + 2),
    );

    expect(plancia.nati, 1, reason: 'niente ricaricamento completo');
    expect(plancia.morti, 0);
    await chiudiLaCasa(tester);
  });

  /* ─── Il velo ────────────────────────────────────────────────────────────
   *
   * «Apro la plancia…» copriva la pagina fino al suo `load`, che aspetta i
   * moduli delle sezioni, i caratteri e ogni foto e istantanea delle
   * telecamere: da fuori casa, secondi di rotella sopra una plancia gia' in
   * piedi. Adesso la pagina dice quando si vede; il `load` resta il ripiego,
   * e sotto a tutti e due c'e' una scadenza. */

  /* Il velo e' l'attesa della plancia, nella sua fase «apro», quando copre:
   * andandosene sfuma per un terzo di secondo, ma da subito non copre piu'
   * niente — i tocchi passano alla plancia. */
  Finder ilVelo() => find.ancestor(
    of: laFase(FaseDelCaricamento.apro),
    matching: find.byWidgetPredicate((w) => w is UscitaDelCaricamento && w.su),
  );

  testWidgets('il velo se ne va appena la pagina si vede, senza aspettare '
      'che sia finita', (tester) async {
    await apriLaCasa(tester);
    final plancia = _PlanciaFinta(daSola: false);
    await tester.pumpWidget(_laSchermata(collegamento, plancia, impostazioni));
    await tester.pump();
    await tester.pump();
    expect(ilVelo(), findsOneWidget, reason: 'la pagina non ha detto niente');

    plancia.siVede!();
    await tester.pump();
    expect(ilVelo(), findsNothing);

    /* E quando poi e' finita non torna su niente. */
    plancia.caricata!();
    await tester.pump();
    expect(ilVelo(), findsNothing);

    await chiudiLaCasa(tester);
  });

  testWidgets('una pagina che non lo dice si scopre al load, come prima', (
    tester,
  ) async {
    await apriLaCasa(tester);
    final plancia = _PlanciaFinta(daSola: false);
    await tester.pumpWidget(_laSchermata(collegamento, plancia, impostazioni));
    await tester.pump();
    await tester.pump();
    expect(ilVelo(), findsOneWidget);

    plancia.caricata!();
    await tester.pump();
    expect(ilVelo(), findsNothing);

    await chiudiLaCasa(tester);
  });

  testWidgets(
    'una pagina che non dice niente non tiene su il velo per sempre',
    (tester) async {
      await apriLaCasa(tester);
      final plancia = _PlanciaFinta(daSola: false);
      await tester.pumpWidget(
        _laSchermata(collegamento, plancia, impostazioni),
      );
      await tester.pump();
      await tester.pump();
      expect(ilVelo(), findsOneWidget);

      await tester.pump(quantoDuraAlPiuIlVelo - const Duration(seconds: 1));
      expect(
        ilVelo(),
        findsOneWidget,
        reason: 'la scadenza non è ancora passata',
      );
      await tester.pump(const Duration(seconds: 2));
      expect(ilVelo(), findsNothing);

      await chiudiLaCasa(tester);
    },
  );

  testWidgets('una pagina che arriva subito non aspetta niente: l\'attesa '
      'lascia la plancia al primo fotogramma, e sfuma sopra una plancia che '
      'già risponde', (tester) async {
    await apriLaCasa(tester);
    final plancia = _PlanciaFinta();
    await tester.pumpWidget(_laSchermata(collegamento, plancia, impostazioni));
    await tester.pump();
    await tester.pump();
    expect(ilVelo(), findsNothing, reason: 'la pagina è finita: niente attesa');
    /* La plancia c'è già, e i tocchi la raggiungono: l'attesa che sfuma
     * sopra non li prende. */
    expect(find.textContaining('LA PLANCIA'), findsOneWidget);
    expect(
      tester
          .hitTestOnBinding(tester.getCenter(find.textContaining('LA PLANCIA')))
          .path
          .any((voce) => voce.target is RenderParagraph),
      isTrue,
    );
    /* E dopo la sfumatura l'attesa non c'è proprio più. */
    await tester.pump();
    await tester.pump(UscitaDelCaricamento.quantoDura * 2);
    await tester.pump();
    expect(find.byType(CaricamentoDellaPlancia), findsNothing);
    await chiudiLaCasa(tester);
  });

  testWidgets(
    'una pagina col suo velo: il load non toglie l\'attesa, la toglie '
    'la pagina quando il suo velo se ne va',
    (tester) async {
      await apriLaCasa(tester);
      final plancia = _PlanciaFinta(daSola: false);
      await tester.pumpWidget(
        _laSchermata(collegamento, plancia, impostazioni),
      );
      await tester.pump();
      await tester.pump();
      plancia.haIlVelo!();
      plancia.caricata!();
      await tester.pump();
      expect(
        ilVelo(),
        findsOneWidget,
        reason: 'sotto c\'è il velo della pagina: non si deve vedere',
      );
      await tester.pump(const Duration(seconds: 3));
      expect(ilVelo(), findsOneWidget);

      plancia.siVede!();
      await tester.pump();
      expect(ilVelo(), findsNothing);
      await chiudiLaCasa(tester);
    },
  );

  testWidgets('una pagina col suo velo che non dice più niente: dopo il load '
      'l\'attesa ha una scadenza sua', (tester) async {
    await apriLaCasa(tester);
    final plancia = _PlanciaFinta(daSola: false);
    await tester.pumpWidget(_laSchermata(collegamento, plancia, impostazioni));
    await tester.pump();
    await tester.pump();
    plancia.haIlVelo!();
    plancia.caricata!();
    await tester.pump();
    await tester.pump(
      quantoAspettaIlVeloDellaPagina - const Duration(seconds: 1),
    );
    expect(ilVelo(), findsOneWidget);
    await tester.pump(const Duration(seconds: 2));
    expect(ilVelo(), findsNothing);
    await chiudiLaCasa(tester);
  });

  testWidgets('ricaricando il velo torna, e aspetta di nuovo la pagina', (
    tester,
  ) async {
    await apriLaCasa(tester);
    final plancia = _PlanciaFinta(daSola: false);
    await tester.pumpWidget(_laSchermata(collegamento, plancia, impostazioni));
    await tester.pump();
    await tester.pump();
    plancia.siVede!();
    await tester.pump();
    expect(ilVelo(), findsNothing);

    tester.state<PlanciaVeraState>(find.byType(PlanciaVera)).ricarica();
    await tester.pump();
    expect(ilVelo(), findsOneWidget, reason: 'la pagina si sta rifacendo');

    plancia.siVede!();
    await tester.pump();
    expect(ilVelo(), findsNothing);

    await chiudiLaCasa(tester);
  });

  testWidgets('mentre la plancia si accende si aspetta: niente «Non riesco» '
      'per un attimo all\'avvio', (tester) async {
    /* Dal video dell'avvio: spinner, poi per un fotogramma «Non riesco ad
     * accendere la plancia», poi la plancia. Bastava un ridisegno qualunque
     * mentre il servitore si accendeva. */
    await apriLaCasa(tester);
    final lenta = _PlanciaLenta();
    await tester.pumpWidget(_laSchermata(collegamento, lenta, impostazioni));
    await tester.pump();
    // Un ridisegno mentre si accende: la casa che cambia, la licenza.
    await tester.pumpWidget(_laSchermata(collegamento, lenta, impostazioni));
    await tester.pump();
    expect(find.text('Non riesco ad accendere la plancia'), findsNothing);
    expect(laFase(FaseDelCaricamento.accendo), findsOneWidget);
    /* E l'attesa e' quella della plancia: niente «Casa · da fuori». */
    expect(find.textContaining('da fuori'), findsNothing);

    lenta.acceso.complete(_ServitoreFinto());
    await tester.pump();
    await tester.pump();
    expect(find.textContaining('LA PLANCIA'), findsOneWidget);
    expect(find.text('Non riesco ad accendere la plancia'), findsNothing);

    await tester.pumpWidget(const SizedBox());
    await chiudiLaCasa(tester);
  });

  testWidgets('se il servitore proprio non si accende, allora lo si dice', (
    tester,
  ) async {
    await apriLaCasa(tester);
    final lenta = _PlanciaLenta();
    await tester.pumpWidget(_laSchermata(collegamento, lenta, impostazioni));
    await tester.pump();
    lenta.acceso.complete(null);
    await tester.pump();
    await tester.pump();
    expect(find.text('Non riesco ad accendere la plancia'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    await chiudiLaCasa(tester);
  });

  /* ─── Sul pannello, la plancia ricordata ─────────────────────────────────
   *
   * «NSPanel ci mette 56 secondi per riavviarsi.» Sul pannello a muro dove
   * sta la plancia si ricorda dall'ultima volta
   * (`plancia/memoria_della_plancia.dart`), e la pagina parte mentre il filo
   * con la casa si apre. Ma una plancia senza la casa non si mostra: resta
   * sotto l'attesa dell'accensione finche' la casa non c'e'. */
  group('sul pannello, con la plancia ricordata', () {
    late Completer<void> laCasaRisponde;
    late Future<void> aperto;

    setUp(() {
      sulMuro = true;
      partenzaDelMuro = DateTime.now();
      planciaNativaPuoVedersi.value = false;
    });
    tearDown(() {
      sulMuro = false;
      planciaNativaPuoVedersi.value = false;
    });

    /// Il pannello appena acceso: la plancia la ricorda, e la casa non ha
    /// ancora risposto — rispondera' quando la prova lo dice.
    Future<void> accendiIlPannello(WidgetTester tester) =>
        tester.runAsync(() async {
          ponte = await PonteFinto.alza();
          final archivio = ArchivioDelleCase(CassaforteInMemoria());
          await archivio.apri();
          final casa = await archivio.aggiungi(
            nome: 'Casa',
            segno: segnoBuono,
            identificativo: chiBuono,
            chiave: chiaveBuona,
            inCasa: ponte.indirizzo,
          );
          laCasaRisponde = Completer<void>();
          collegamento = Collegamento(
            archivio: archivio,
            sonda: Sonda(
              bussa: (dove) async {
                await laCasaRisponde.future;
                return dove == ponte.indirizzo.salute;
              },
            ),
            memoriaDellaPlancia: _MemoriaFinta()
              ..cose[casa.id] = PonteFinto.planciaNelPonte(),
          );
          aperto = collegamento.apri();
          await _finoA(() => collegamento.pannelloRicordato);
          impostazioni = Impostazioni(
            sulTelefono: true,
            android: true,
            dispensa: DispensaInMemoria(),
          );
          await impostazioni.carica();
        });

    Future<void> arrivaLaCasa(WidgetTester tester) => tester.runAsync(() async {
      laCasaRisponde.complete();
      await aperto;
      await _finoA(
        () => collegamento.dentro && !collegamento.pannelloRicordato,
      );
    });

    int quanteVolteChiestaLaPlancia() => ponte.arrivati
        .where((quale) => quale['type'] == 'ponte/plancia')
        .length;

    testWidgets('la pagina parte prima della casa, e resta sotto l\'attesa '
        'finché la casa non c\'è', (tester) async {
      await accendiIlPannello(tester);
      final plancia = _PlanciaFinta(daSola: false);
      await tester.pumpWidget(
        _laSchermata(collegamento, plancia, impostazioni),
      );
      await tester.pump();
      await tester.pump();

      expect(collegamento.dentro, isFalse);
      expect(plancia.nati, 1, reason: 'la pagina non ha aspettato il filo');
      expect(ilVelo(), findsOneWidget);
      /* Una cosa sola che avanza: l'attesa dell'accensione, senza la riga
       * del «sto ricollegando» sopra. */
      expect(find.byType(LinearProgressIndicator), findsNothing);
      expect(planciaNativaPuoVedersi.value, isFalse);

      /* La pagina e' finita e dice che si vede: senza la casa sarebbe una
       * plancia di tessere vuote, e sotto l'attesa resta. */
      plancia.caricata!();
      plancia.siVede!();
      await tester.pump();
      await tester.pump();
      expect(ilVelo(), findsOneWidget);
      expect(planciaNativaPuoVedersi.value, isFalse);
      /* Anche oltre la scadenza del velo: quella e' per una pagina che non
       * dice niente, non per una casa che non c'e' ancora. */
      await tester.pump(quantoDuraAlPiuIlVelo + const Duration(seconds: 1));
      await tester.pump();
      expect(ilVelo(), findsOneWidget);
      expect(planciaNativaPuoVedersi.value, isFalse);

      /* La casa arriva: la pagina, aperta senza di lei, si rifa' una volta
       * — e fra la casa che arriva e la pagina rifatta non si scopre. */
      final chiestaPrima = quanteVolteChiestaLaPlancia();
      await arrivaLaCasa(tester);
      await tester.pump();
      expect(ilVelo(), findsOneWidget, reason: 'si è scoperta per un attimo');
      await tester.pump();
      expect(ilVelo(), findsOneWidget);
      expect(planciaNativaPuoVedersi.value, isFalse);
      expect(plancia.nati, 1, reason: 'la stessa plancia: lo stesso riquadro');
      expect(plancia.morti, 0);
      await tester.runAsync(
        () => _finoA(() => quanteVolteChiestaLaPlancia() > chiestaPrima + 1),
      );

      /* E adesso che la casa c'e', appena la pagina si vede l'attesa va. */
      plancia.siVede!();
      await tester.pump();
      await tester.pump();
      expect(ilVelo(), findsNothing);
      expect(planciaNativaPuoVedersi.value, isTrue);

      await tester.pumpWidget(const SizedBox());
      await chiudiLaCasa(tester);
    });

    testWidgets('se la casa arriva prima che la pagina sia finita, la pagina '
        'non si rifà: è già quella buona', (tester) async {
      await accendiIlPannello(tester);
      final plancia = _PlanciaFinta(daSola: false);
      await tester.pumpWidget(
        _laSchermata(collegamento, plancia, impostazioni),
      );
      await tester.pump();
      await tester.pump();
      expect(plancia.nati, 1);
      expect(ilVelo(), findsOneWidget);

      await arrivaLaCasa(tester);
      await tester.pump();
      await tester.pump();
      /* La casa ha detto la sua, una volta, aprendo il filo: nessuno ha
       * ricaricato, e quindi nessuno gliel'ha richiesta. */
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 200)),
      );
      expect(quanteVolteChiestaLaPlancia(), 1);
      expect(ilVelo(), findsOneWidget, reason: 'la pagina non si vede ancora');

      plancia.siVede!();
      await tester.pump();
      await tester.pump();
      expect(ilVelo(), findsNothing);
      expect(planciaNativaPuoVedersi.value, isTrue);
      expect(plancia.nati, 1);
      expect(plancia.morti, 0);

      await tester.pumpWidget(const SizedBox());
      await chiudiLaCasa(tester);
    });
  });
}

/// Una memoria della plancia che sta in una mappa.
class _MemoriaFinta implements MemoriaDellaPlancia {
  final Map<String, Object?> cose = {};

  @override
  Object? leggi(String casa) => cose[casa];

  @override
  void scrivi(String casa, Object? risposta) {
    if (risposta == null) {
      cose.remove(casa);
    } else {
      cose[casa] = risposta;
    }
  }
}
