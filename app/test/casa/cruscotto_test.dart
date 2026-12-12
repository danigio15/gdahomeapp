/// Le prove del cruscotto di chi installa, viste dall'app.
///
/// Sono la gemella di quelle della console, e provano la stessa domanda —
/// `ponte/quadro/stato` — che risponde a due cose in una: **dove** si aprono
/// il cruscotto e la gestione, e **con che codice**.
///
/// Il codice e' la parte che, sbagliata, non si vede subito. Sta nella scheda
/// dell'add-on — e' quello che fa esistere la voce — e dentro Home Assistant
/// la pagina non lo richiede: gliela passa la tessera. Nell'app se lo faceva
/// ribattere, perche' l'app aveva solo l'indirizzo: due volte lo stesso
/// codice, e la seconda e' quella che fa pensare che la prima sia andata
/// storta.
///
/// Qui, e non in una prova di schermate: non c'e' niente da disegnare, e una
/// prova che apre un filo vero in tempo vero non ha le corse di una che gira
/// nel tempo finto di un widget.
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/cruscotto.dart';
import 'package:gdahome/ponte/filo.dart';

import '../ponte/ponte_finto.dart';

void main() {
  late PonteFinto ponte;
  late Filo filo;

  setUp(() async {
    ponte = await PonteFinto.alza();
    filo = Filo.fisso(
      indirizzo: ponte.indirizzo,
      segno: segnoBuono,
      chi: chiBuono,
      chiave: chiaveBuona,
    );
    await filo.apri();
  });

  tearDown(() async {
    await filo.chiudi();
    await ponte.spegni();
  });

  /* Che la domanda sia **arrivata**, non solo che la risposta sia vuota.
   *
   * Senza questa riga due di queste prove passavano a vuoto: si aspettavano il
   * vuoto, e il vuoto glielo dava un ponte che a quella domanda non rispondeva
   * affatto — nel ponte finto `ponte/quadro/` non passava la guardia, come nel
   * ponte vero non passava il giro. Una prova verde per il motivo sbagliato
   * non prova niente, e questa e' la riga che la smaschera. */
  void laDomandaCEArrivata() {
    expect(
      ponte.chieste.any((quale) => quale['type'] == 'ponte/quadro/stato'),
      isTrue,
      reason: 'il ponte non l\'ha nemmeno sentita: il vuoto non vuol dire no',
    );
  }

  test('in una casa qualunque il cruscotto non c\'è', () async {
    final detto = await IlCruscotto(filo).dove();
    laDomandaCEArrivata();
    expect(detto.cruscotto, '');
    expect(detto.gestione, '');
    expect(detto.chiave, '');
    expect(detto.chiaveGestione, '');
  });

  test('da chi installa esce l\'indirizzo, e il codice che lo apre', () async {
    ponte.lInstallatore = true;
    ponte.ilCodiceDelCruscotto = 'codice-del-cruscotto';

    final detto = await IlCruscotto(filo).dove();
    expect(detto.cruscotto, 'https://quadro.gdahome.org/console/');
    expect(detto.chiave, 'codice-del-cruscotto');
  });

  test('dove il ponte il codice non lo dà, si batte a mano', () async {
    /* E' il caso di chi non amministra quella casa: il ponte vero il codice
     * lo manda **solo** a chi amministra, perche' in Home Assistant quella
     * voce e' riservata a chi amministra e di là c'è l'elenco dei clienti di
     * qualcuno. La voce resta, il codice si ribatte: com'era prima, e non è
     * un guasto. */
    ponte.lInstallatore = true;
    ponte.ilCodiceDelCruscotto = '';

    final detto = await IlCruscotto(filo).dove();
    expect(detto.cruscotto, 'https://quadro.gdahome.org/console/');
    expect(detto.chiave, '');
  });

  test('un codice senza la sua porta non si tiene', () async {
    /* Senza l'indirizzo quel codice non apre niente, e portarselo dietro
     * sarebbe tenerlo in giro per niente. */
    ponte.lInstallatore = false;
    ponte.ilCodiceDelCruscotto = 'un-codice-che-non-apre-niente';

    final detto = await IlCruscotto(filo).dove();
    laDomandaCEArrivata();
    expect(detto.cruscotto, '');
    expect(detto.chiave, '');
  });

  test(
    'la plancia del menu: chiesta per nome, con le sezioni spente',
    () async {
      /* «Se l'utente non vede la plancia dove c'e' l'auto non deve poter vedere
     * le cose»: il menu chiede per la plancia aperta, e il ponte dice cosa ci
     * e' spento e se chi guarda la puo' configurare. */
      ponte.sezioniSpenteDellaPlancia = {'ev', 'salute'};
      ponte.puoConfigurare = false;

      final detto = await IlCruscotto(filo).dove(profilo: 'telecamere');
      final chiesta = ponte.chieste.lastWhere(
        (quale) => quale['type'] == 'ponte/quadro/stato',
      );
      expect(chiesta['profilo'], 'telecamere');
      expect(detto.sezioniSpente, {'ev', 'salute'});
      expect(detto.puoConfigurare, isFalse);
      expect(detto.amministra, isTrue);
      expect(detto.risposto, isTrue);
    },
  );

  test(
    'un ponte di prima non dice chi configura: configura chi amministra',
    () async {
      ponte.amministra = false;

      final detto = await IlCruscotto(filo).dove();
      final chiesta = ponte.chieste.lastWhere(
        (quale) => quale['type'] == 'ponte/quadro/stato',
      );
      expect(chiesta.containsKey('profilo'), isFalse);
      expect(detto.sezioniSpente, isEmpty);
      expect(detto.puoConfigurare, isFalse);
    },
  );
}
