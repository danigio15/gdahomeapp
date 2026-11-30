// Il pannello a muro si ricollega presto: all'accensione il Wi-Fi arriva dopo
// l'app, e con l'attesa del telefono (fino a mezzo minuto) il Salone e' entrato
// nella casa 35 secondi dopo che la rete c'era gia'.
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/collegamento.dart';

void main() {
  test('sul muro si riprova al piu\' ogni tre secondi', () {
    final ritmo = ritmoDelFilo(muro: true);
    expect(ritmo.attesaMassima, const Duration(seconds: 3));
    /* Trenta secondi di Wi-Fi che si accende, a 400 ms l'uno, prima di
     * contarla come caduta. */
    expect(ritmo.quantiTentativiAFreddo * 400, greaterThanOrEqualTo(30000));
  });

  test('sul telefono resta come prima', () {
    final ritmo = ritmoDelFilo(muro: false);
    expect(ritmo.attesaMassima, const Duration(seconds: 30));
    expect(ritmo.quantiTentativiAFreddo, 6);
  });
}
