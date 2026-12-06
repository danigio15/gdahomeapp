// Lo Shelly appena acceso: la rete arriva dopo GdAHome Muro. Nei primi
// minuti una casa che non risponde ancora non e' «Riconnessione…» (la
// schermata bianca del telefono): e' il pannello che si sta accendendo.
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/muro/sul_muro.dart';

void main() {
  tearDown(() => sulMuro = false);

  test('sul muro, nei primi minuti dall\'avvio, si sta ancora accendendo', () {
    sulMuro = true;
    partenzaDelMuro = DateTime(2026, 12, 6, 21, 50);
    expect(sulMuroAppenaPartito(DateTime(2026, 12, 6, 21, 51)), isTrue);
    expect(sulMuroAppenaPartito(DateTime(2026, 12, 6, 21, 54)), isFalse);
  });

  test('sul telefono no: la casa che non risponde si dice subito', () {
    sulMuro = false;
    partenzaDelMuro = DateTime(2026, 12, 6, 21, 50);
    expect(sulMuroAppenaPartito(DateTime(2026, 12, 6, 21, 50, 5)), isFalse);
  });
}
