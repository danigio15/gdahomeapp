import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/casa/il_lucchetto.dart';
import 'package:gdahome/casa/la_guardia.dart';
import 'package:gdahome/notifiche/consegna.dart';
import 'package:gdahome/notifiche/dove_apre.dart';
import 'package:gdahome/notifiche/modello.dart';
import 'package:gdahome/notifiche/postino.dart';
import 'package:gdahome/schermate/campanello.dart';
import 'package:gdahome/vestito/tema.dart';

/// «Stai entrando»: la centrale conta il tempo per disinserire, e al
/// telefono arriva una notifica col conto alla rovescia e «Disinserisci»,
/// che si preme solo dopo il volto o l'impronta.
class _Guardia implements LaGuardia {
  _Guardia(this.risposta);
  final ComeEAndata risposta;
  final chieste = <String>[];

  @override
  Future<CosaSaFareIlTelefono> cosaSaFare() async => const CosaSaFareIlTelefono(
    sa: {ComeRiconosce.volto},
    ceUnaGuardiaDelSistema: true,
  );

  @override
  Future<ComeEAndata> chiedi({required String perche}) async {
    chieste.add(perche);
    return risposta;
  }
}

class _Postino extends Postino {
  _Postino(Collegamento collegamento)
    : super(collegamento: collegamento, cassaforte: CassaforteInMemoria());
  final premuti = <String>[];

  @override
  Future<void> premi(ToccoDellaNotifica tocco, String tasto) async =>
      premuti.add(tasto);
}

NotificaArrivata _ingresso() => NotificaArrivata.leggi({
  'v': 1,
  'id': 'i-1',
  'tipo': 'ingresso',
  'cat': 'urgenti',
  'urg': 'urgente',
  'titolo': '🔑 Stai entrando: disinserisci',
  'testo': 'Casa · hai 30 secondi prima che scatti',
  'quando': DateTime(2026, 12, 8, 19, 0).millisecondsSinceEpoch,
  'scade': DateTime(2026, 12, 8, 19, 0, 30).millisecondsSinceEpoch,
  'conta': true,
  'azioni': [
    {'id': 'disinserisci', 'etichetta': 'Disinserisci', 'guardia': true},
    {'id': 'guarda', 'etichetta': 'Guarda', 'apre': true},
  ],
})!;

void main() {
  tearDown(() => guardiaDeiTasti = const NessunaGuardia());

  test('la busta porta il conto alla rovescia e il tasto protetto', () {
    final notifica = _ingresso();
    expect(notifica.conta, isTrue);
    expect(notifica.tasti.first.guardia, isTrue);
    expect(notifica.tasti.last.guardia, isFalse);
    expect(
      tempoCheResta(notifica, DateTime(2026, 12, 8, 19, 0, 10)),
      20 * 1000,
    );
    /* Finito il tempo, se ne va lo stesso: almeno un secondo. */
    expect(tempoCheResta(notifica, DateTime(2026, 12, 8, 19, 5)), 1000);
    /* Le altre non contano. */
    final altra = NotificaArrivata.leggi({
      'v': 1,
      'id': 'x',
      'titolo': 'Antifurto',
      'azioni': [
        {'id': 'disinserisci', 'etichetta': 'Disinserisci'},
      ],
    })!;
    expect(altra.conta, isFalse);
    expect(altra.tasti.single.guardia, isFalse);
  });

  test(
    '«Stai entrando» e\' spenta di serie, fra le urgenti, verso Sicurezza',
    () {
      expect(const ImpostazioniDelleNotifiche().evento('ingresso'), isFalse);
      expect(const ImpostazioniDelleNotifiche().evento('antifurto'), isTrue);
      expect(
        const ImpostazioniDelleNotifiche(eventi: {'ingresso': true})
            .evento('ingresso'),
        isTrue,
      );
      expect(categorieDelleNotifiche['urgenti'], contains('ingresso'));
      expect(sezioneDelTipo['ingresso'], 'sicurezza');
      expect(avvisiDiSicurezza, isNot(contains('ingresso')));
    },
  );

  group('«Disinserisci» col volto o l\'impronta', () {
    late Collegamento collegamento;
    late _Postino postino;
    setUp(() {
      collegamento = Collegamento(
        archivio: ArchivioDelleCase(CassaforteInMemoria()),
      );
      postino = _Postino(collegamento);
    });

    Future<void> premi(WidgetTester tester) async {
      final notifica = _ingresso();
      await tester.pumpWidget(
        MaterialApp(
          theme: temaChiaro(),
          home: Builder(
            builder: (context) => Scaffold(
              body: TextButton(
                onPressed: () => apriLaNotifica(
                  context,
                  tocco: ToccoDellaNotifica(
                    casa: 'c',
                    notifica: notifica,
                    tasto: 'disinserisci',
                  ),
                  collegamento: collegamento,
                  postino: postino,
                ),
                child: const Text('tocca'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('tocca'));
      await tester.pumpAndSettle();
    }

    testWidgets('riconosciuto: il tasto va alla casa', (tester) async {
      final guardia = _Guardia(ComeEAndata.si);
      guardiaDeiTasti = guardia;
      await premi(tester);
      expect(guardia.chieste, ['Per disinserire l\'antifurto']);
      expect(postino.premuti, ['disinserisci']);
      expect(find.text('Disinserisci: fatto'), findsOneWidget);
    });

    testWidgets('non riconosciuto: non parte niente', (tester) async {
      final guardia = _Guardia(ComeEAndata.no);
      guardiaDeiTasti = guardia;
      await premi(tester);
      expect(guardia.chieste, hasLength(1));
      expect(postino.premuti, isEmpty);
    });

    testWidgets('un telefono che non sa farlo lo lascia passare', (
      tester,
    ) async {
      guardiaDeiTasti = _Guardia(ComeEAndata.nonSaFarlo);
      await premi(tester);
      expect(postino.premuti, ['disinserisci']);
    });
  });
}
