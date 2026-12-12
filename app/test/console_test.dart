/// Le prove della schermata Console: la coda si vede, si apre, si risponde.
///
/// E la cosa che si paga piu' cara se e' sbagliata: la voce del menu. La
/// Console la vede **una casa sola al mondo**, e in tutte le altre non deve
/// esserci proprio — una porta che c'e' e non si apre e' peggio di una porta
/// che non c'e'.
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/ponte/sonda.dart';
import 'package:gdahome/schermate/barra.dart';
import 'package:gdahome/schermate/console.dart';
import 'package:gdahome/schermate/menu.dart';
import 'package:gdahome/vestito/oggetti.dart';

import 'ponte/ponte_finto.dart';

const _unaCasa = 'casa_0123456789abcdef0123456789abcdef';

Future<Collegamento> _casaCollegata(PonteFinto ponte) async {
  final archivio = ArchivioDelleCase(CassaforteInMemoria());
  await archivio.apri();
  await archivio.aggiungi(
    nome: 'Casa mia',
    segno: segnoBuono,
    identificativo: chiBuono,
    chiave: chiaveBuona,
    inCasa: ponte.indirizzo,
  );
  final collegamento = Collegamento(
    archivio: archivio,
    sonda: Sonda(bussa: (dove) async => dove == ponte.indirizzo.salute),
  );
  await collegamento.apri();
  return collegamento;
}

/* Un giro di andata e ritorno col ponte finto vuole il tempo vero — i socket
 * parlano solo li' — e le continuazioni dell'app girano nel tempo finto. */
Future<void> _lasciaFare(WidgetTester tester) async {
  for (var giro = 0; giro < 5; giro += 1) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 250)),
    );
    await tester.pump();
  }
}

void main() {
  /* Console, Cruscotto e Gestione sono anche di chi amministra
   * (`soloPerChiAmministra`): qui si guarda chi amministra, e quella regola
   * ha le sue prove in `ruoli_nel_menu_test.dart`. */
  test('la voce Console c\'è in una casa sola, e nelle altre no', () {
    expect(
      vociDellaBarra(chiAmministra: true),
      isNot(contains(Sezione.console)),
    );
    expect(
      vociDellaBarra(chiAmministra: true, conLaConsole: true),
      contains(Sezione.console),
    );
    /* E il resto del menu non cambia: e' una voce in piu', non un menu
     * diverso. */
    expect(
      vociDellaBarra(chiAmministra: true, conLaConsole: true).length,
      vociDellaBarra(chiAmministra: true).length + 1,
    );
  });

  test('la voce Cruscotto c\'è solo da chi installa', () {
    /* Come la Console: a decidere se esiste è il ponte, non l'app. In casa di
     * un cliente quella voce non c'è proprio — una porta che non si apre è
     * peggio di una porta che non c'è. */
    expect(
      vociDellaBarra(chiAmministra: true),
      isNot(contains(Sezione.cruscotto)),
    );
    expect(
      vociDellaBarra(chiAmministra: true, conIlCruscotto: true),
      contains(Sezione.cruscotto),
    );
    expect(
      vociDellaBarra(chiAmministra: true, conIlCruscotto: true).length,
      vociDellaBarra(chiAmministra: true).length + 1,
    );
    /* E le due voci sono indipendenti: chi risponde alle chat non è per
     * questo un installatore, e viceversa. */
    expect(
      vociDellaBarra(chiAmministra: true, conLaConsole: true),
      isNot(contains(Sezione.cruscotto)),
    );
    expect(
      vociDellaBarra(chiAmministra: true, conIlCruscotto: true),
      isNot(contains(Sezione.console)),
    );
  });

  test('la voce Gestione c\'è solo dove si tiene il quadro', () {
    /* La terza delle tre, e per un pezzo era l'unica che nell'app non c'era
     * proprio: il ponte fabbricava già la sua voce nella barra di Home
     * Assistant, e qui nessuno l'aveva mai scritta. Non era rotta: mancava. */
    expect(
      vociDellaBarra(chiAmministra: true),
      isNot(contains(Sezione.gestione)),
    );
    expect(
      vociDellaBarra(chiAmministra: true, conLaGestione: true),
      contains(Sezione.gestione),
    );
    expect(
      vociDellaBarra(chiAmministra: true, conLaGestione: true).length,
      vociDellaBarra(chiAmministra: true).length + 1,
    );
    /* Indipendente dalle altre due, come le altre due fra loro. */
    expect(
      vociDellaBarra(chiAmministra: true, conIlCruscotto: true),
      isNot(contains(Sezione.gestione)),
    );
    expect(
      vociDellaBarra(chiAmministra: true, conLaGestione: true),
      isNot(contains(Sezione.cruscotto)),
    );
  });

  test('ogni sezione ha il suo disegno, e nessuna ne divide uno', () {
    /* Due voci vicine con lo stesso disegno sono due voci che si leggono
     * uguali: nella barra il nome si legge, ma il disegno è quello che si
     * riconosce prima. `gestione` era nata con quello della Console.
     *
     * «Vicine» vuol dire nello stesso menu, e i menu sono due: quello del
     * telefono (e del browser) e quello del pannello a muro, che ha solo la
     * Plancia, le Notifiche e le sue voci (`vociDellaBarra(sulMuro: true)`).
     * Una voce del pannello e una del telefono non si vedono mai insieme: il
     * «Widget del telefono» ha il disegno delle azioni rapide, come lo Zigbee
     * del pannello, e su nessuno schermo stanno una accanto all'altra. */
    final menu = {
      'telefono': [
        for (final una in Sezione.values)
          if (!una.soloSulMuro) una,
      ],
      'pannello': vociDellaBarra(sulMuro: true),
    };
    for (final quale in menu.entries) {
      final disegni = <String, Sezione>{};
      for (final una in quale.value) {
        final gia = disegni[una.disegno];
        expect(
          gia,
          isNull,
          reason:
              'nel menu del ${quale.key} ${una.name} e ${gia?.name} hanno lo '
              'stesso disegno «${una.disegno}»',
        );
        disegni[una.disegno] = una;
      }
    }
    for (final una in Sezione.values) {
      /* E deve esistere davvero: un disegno che non c'è lascia un buco. */
      expect(
        disegniDegliOggetti,
        contains(una.disegno),
        reason: 'il disegno «${una.disegno}» di ${una.name} non esiste',
      );
    }
    /* E nessuna voce del pannello resta fuori dai due menu. */
    expect({
      ...menu['telefono']!,
      ...menu['pannello']!,
    }, Sezione.values.toSet());
  });

  testWidgets('la coda si vede, si apre un filo e si risponde', (tester) async {
    late PonteFinto ponte;
    late Collegamento collegamento;
    await tester.runAsync(() async {
      ponte = await PonteFinto.alza();
      ponte.laConsole = true;
      ponte.unaCasaChiedeAiuto(
        _unaCasa,
        'Le telecamere non partono.',
        nome: 'Persona 1',
      );
      collegamento = await _casaCollegata(ponte);
    });

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: SchermataDellaConsole(collegamento: collegamento)),
      ),
    );
    await _lasciaFare(tester);

    /* L'elenco: chi ha scritto, quanto c'e' da leggere, e l'ultima cosa
     * detta. L'insegna scrive in maiuscolo, come sulla plancia. */
    expect(find.text('Conversazioni · 1 da leggere'), findsOneWidget);
    expect(find.text('Persona 1'), findsOneWidget);
    expect(find.text('Le telecamere non partono.'), findsOneWidget);

    await tester.tap(find.text('Persona 1'));
    await _lasciaFare(tester);

    /* Dentro: il filo, e la strada per tornare indietro. */
    expect(find.text('Tutte le conversazioni'), findsOneWidget);
    expect(find.text('Le telecamere non partono.'), findsOneWidget);
    /* E sotto il fumetto c'e' scritto chi l'ha detto. Da questa parte l'altro
     * non e' «chi fa l'app» — quello sono io — ma la casa che ha chiesto
     * aiuto: scambiarli vorrebbe dire leggere le proprie risposte come
     * domande. */
    expect(find.textContaining('Persona 1 ·'), findsOneWidget);
    expect(find.textContaining('chi fa l\'app'), findsNothing);

    await tester.enterText(find.byType(TextField).last, 'Che modello sono?');
    await tester.tap(find.byTooltip('Manda'));
    await _lasciaFare(tester);
    expect(find.text('Che modello sono?'), findsWidgets);
    /* La risposta e' partita davvero, e per il centralino viene dalla
     * console: e' quella che nella casa di chi ha chiesto aiuto arriva come
     * risposta dell'assistenza. */
    expect(ponte.fili[_unaCasa]!.last['da'], 'console');
    /* E aperta vuol dire letta: il pallino se ne va. */
    expect(ponte.conversazioni.single['non_letti'], 0);

    /* Si chiude la schermata prima di finire: il giro dei dieci secondi si
     * spegne con lei, e la prova non resta con un timer appeso. */
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.runAsync(() async {
      await collegamento.chiudi();
      await ponte.spegni();
    });
  });

  testWidgets('da nascosta non chiede niente, e chiede appena la si guarda', (
    tester,
  ) async {
    /* La home tiene in piedi la Console in ogni casa, anche dove la coda non
     * c'e': prima chiedeva all'avvio e poi ogni dieci secondi, da nascosta,
     * e nelle altre case il ponte rispondeva di no. Nascosta, per la home, e'
     * un TickerMode spento. */
    late PonteFinto ponte;
    late Collegamento collegamento;
    await tester.runAsync(() async {
      ponte = await PonteFinto.alza();
      ponte.laConsole = true;
      collegamento = await _casaCollegata(ponte);
    });
    int chieste() =>
        ponte.arrivati.where((u) => u['type'] == 'ponte/console/coda').length;

    Widget console({required bool siVede}) => MaterialApp(
      home: Scaffold(
        body: TickerMode(
          enabled: siVede,
          child: SchermataDellaConsole(collegamento: collegamento),
        ),
      ),
    );

    await tester.pumpWidget(console(siVede: false));
    await _lasciaFare(tester);
    /* Il giro dei dieci secondi passa, e resta tutto fermo. */
    await tester.pump(const Duration(seconds: 11));
    await _lasciaFare(tester);
    expect(chieste(), 0);

    await tester.pumpWidget(console(siVede: true));
    await _lasciaFare(tester);
    expect(chieste(), 1);
    expect(find.text('Nessuno ha scritto'), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.runAsync(() async {
      await collegamento.chiudi();
      await ponte.spegni();
    });
  });

  testWidgets('senza coda si dice cosa ci arriverà', (tester) async {
    late PonteFinto ponte;
    late Collegamento collegamento;
    await tester.runAsync(() async {
      ponte = await PonteFinto.alza();
      ponte.laConsole = true;
      collegamento = await _casaCollegata(ponte);
    });

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: SchermataDellaConsole(collegamento: collegamento)),
      ),
    );
    await _lasciaFare(tester);
    expect(find.text('Nessuno ha scritto'), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.runAsync(() async {
      await collegamento.chiudi();
      await ponte.spegni();
    });
  });
}
