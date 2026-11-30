/// L'aiutante che cade: morto, o piantato, con un lavoro in mano.
///
/// L'aiutante e' uno solo per tutta l'app (`altrove/isolato.dart`), e prima
/// nessuno guardava se c'era ancora: un aiutante morto o piantato teneva in
/// mano per sempre il lavoro che aveva, e tutti quelli dopo. Da li' nessuno
/// apriva piu' una busta grande ne' leggeva un messaggio grande — il
/// `get_states`, la plancia — e l'app restava a «sto cercando la casa»
/// finche' non si riavviava il telefono.
///
/// Sta in un file suo apposta: l'aiutante e' di tutto il processo, e
/// piantarlo qui non deve toccare le prove degli altri file.
library;

import 'dart:convert';
import 'dart:isolate';

import 'package:cryptography/cryptography.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/ponte/altrove/altrove.dart';
import 'package:gdahome/ponte/cifra.dart';

/// Un lavoro che non finisce mai, e non lascia girare nient'altro: un
/// aiutante che lo prende in mano e' piantato.
int _perSempre() {
  var giri = 0;
  while (giri >= 0) {
    giri = (giri + 1) % 1000;
  }
  return giri;
}

void main() {
  final tempoDiPrima = quantoPuoDurareUnLavoroAltrove;

  setUp(() {
    /* Tempi da prova: non si aspetta mezzo minuto per vedere un aiutante
     * piantato. Abbastanza larghi da lasciar fare a uno vivo il suo lavoro. */
    quantoPuoDurareUnLavoroAltrove = const Duration(milliseconds: 400);
  });
  tearDown(() => quantoPuoDurareUnLavoroAltrove = tempoDiPrima);

  test('un aiutante morto con un lavoro in mano lo fa fallire, e il lavoro '
      'dopo ne sveglia uno nuovo', () async {
    /* Un lavoro normale prima: l'aiutante e' vivo e sveglio. */
    expect(await altrove(() => 2 + 2), 4);

    /* Poi muore mentre lavora. */
    await expectLater(
      altrove<int>(() => Isolate.exit()),
      throwsA(isA<AiutanteCaduto>()),
    );

    /* E il lavoro dopo trova qualcuno. */
    expect(await altrove(() => 'ancora qui'), 'ancora qui');
  });

  test('un aiutante piantato non tiene i lavori per sempre', () async {
    final piantato = altrove<int>(_perSempre);
    /* Questo arriva dopo, e resta in fila dietro: anche lui deve saperlo. */
    final inFila = altrove(() => 'in fila');

    await expectLater(piantato, throwsA(isA<AiutanteCaduto>()));
    await expectLater(inFila, throwsA(isA<AiutanteCaduto>()));

    /* Quello piantato si butta, e il prossimo ne trova uno nuovo. */
    expect(await altrove(() => 'ancora qui'), 'ancora qui');
  });

  test('le buste grandi si chiudono e si aprono anche con l\'aiutante '
      'piantato', () async {
    /* E' il punto di tutto: con un aiutante piantato non si deve restare
     * senza buste grandi. Si fanno qui, piu' lente, e il filo va avanti. */
    final chiave = SecretKey(List<int>.generate(32, (i) => i));
    final casa = Busta(chiave, io: DaChi.casa);
    final telefono = Busta(chiave, io: DaChi.telefono);
    final grande = jsonEncode({'stati': 'acceso ' * 5000});
    expect(grande.length, greaterThan(Busta.sogliaAltrove));

    final primo = expectLater(
      altrove<int>(_perSempre),
      throwsA(isA<AiutanteCaduto>()),
    );
    final chiusa = await casa.chiudi(grande);
    await primo;

    final secondo = expectLater(
      altrove<int>(_perSempre),
      throwsA(isA<AiutanteCaduto>()),
    );
    final aperta = await telefono.apri(chiusa);
    await secondo;

    expect(aperta, grande);
  });
}
