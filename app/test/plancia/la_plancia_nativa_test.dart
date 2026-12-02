// La plancia del pannello a muro mostrata da Android, fuori da Flutter
// (`riquadro/nativa.dart`): si fa vedere solo quando Flutter non ha niente
// da mostrarle davanti.
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/schermate/da_parte.dart';
import 'package:gdahome/schermate/riquadro/nativa.dart';

void main() {
  test('si vede solo pronta, in cima e non coperta', () {
    expect(
      laPlanciaNativaSiVede(puoVedersi: true, inCima: true, coperta: false),
      isTrue,
    );
    // L'attesa o l'errore di Flutter davanti.
    expect(
      laPlanciaNativaSiVede(puoVedersi: false, inCima: true, coperta: false),
      isFalse,
    );
    // Una schermata o un dialogo aperti sopra.
    expect(
      laPlanciaNativaSiVede(puoVedersi: true, inCima: false, coperta: false),
      isFalse,
    );
    // Il menu che entra.
    expect(
      laPlanciaNativaSiVede(puoVedersi: true, inCima: true, coperta: true),
      isFalse,
    );
  });

  test('il menu che copre anche solo in parte lo dice', () {
    const LaPlanciaDaParte().siFaDaParte(true);
    expect(planciaCopertaInParte.value, isTrue);
    const LaPlanciaDaParte().siFaDaParte(false);
    expect(planciaCopertaInParte.value, isFalse);
  });
}
