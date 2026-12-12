/// La separazione dei ruoli nel menu dell'app.
///
/// «Anche se non e' amministratore devono scomparire le voci dal menu [...]
/// Se creo una plancia per telecamere a una persona [...] crea una
/// separazione completa dei ruoli e delle abilitazioni e delle cose che
/// vengono mostrate nell'app.» E: «GdANav deve esserci, ma ovviamente l'auto
/// deve comparire solo se ha la plancia dove e' presente l'auto».
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/sezioni_della_plancia.dart';
import 'package:gdahome/notifiche/modello.dart';
import 'package:gdahome/schermate/barra.dart';
import 'package:gdahome/schermate/menu.dart';

void main() {
  const diChiAmministra = {
    Sezione.console,
    Sezione.cruscotto,
    Sezione.gestione,
    Sezione.zigbee,
    Sezione.aggiornamenti,
    Sezione.dispositivi,
    Sezione.automazioni,
    Sezione.aiutanti,
  };

  test('chi non amministra non vede le voci di chi amministra, nemmeno col '
      'lucchetto', () {
    final voci = vociDellaBarra(
      conLaConsole: true,
      conIlCruscotto: true,
      conLaGestione: true,
      conZigbee: true,
      bloccate: {
        for (final una in Sezione.values)
          if (una.diPremium) una,
      },
    );
    for (final una in diChiAmministra) {
      expect(voci, isNot(contains(una)), reason: una.name);
    }
    expect(voci, isNot(contains(Sezione.configurazione)));
    /* Le cose del telefono restano a tutti, e il navigatore pure. */
    expect(
      voci,
      containsAll([
        Sezione.plancia,
        Sezione.notifiche,
        Sezione.impostazioniDellApp,
        Sezione.navigatore,
      ]),
    );
  });

  test('chi amministra le vede, anche col lucchetto', () {
    final voci = vociDellaBarra(
      chiAmministra: true,
      conLaConsole: true,
      conIlCruscotto: true,
      conLaGestione: true,
      conZigbee: true,
      bloccate: {
        for (final una in Sezione.values)
          if (una.diPremium) una,
      },
    );
    expect(voci, containsAll(diChiAmministra));
    expect(voci, contains(Sezione.configurazione));
  });

  test('la Configurazione la vede chi puo\' configurare la plancia aperta', () {
    expect(
      vociDellaBarra(chiAmministra: true, puoConfigurare: false),
      isNot(contains(Sezione.configurazione)),
    );
    expect(
      vociDellaBarra(puoConfigurare: true),
      contains(Sezione.configurazione),
    );
  });

  test('una sezione spente nella plancia non sta nel menu', () {
    final voci = vociDellaBarra(
      chiAmministra: true,
      sezioniSpente: {sezioneDellaSalute, sezioneDelleAutomazioni},
      bloccate: {Sezione.salute, Sezione.automazioni},
    );
    expect(voci, isNot(contains(Sezione.salute)));
    expect(voci, isNot(contains(Sezione.automazioni)));
    /* GdANav resta: l'auto sulla sua tessera la toglie `IlFiloDellaVettura`. */
    expect(
      vociDellaBarra(sezioniSpente: {sezioneDellAuto}),
      contains(Sezione.navigatore),
    );
  });

  group('le sezioni spente, dai valori della plancia', () {
    test('cd_sections, come testo o come oggetto', () {
      expect(sezioniSpenteDai({'cd_sections': '{"ev":false,"home":true}'}), {
        'ev',
      });
      expect(
        sezioniSpenteDai({
          'cd_sections': {'salute': false, 'ev': true},
        }),
        {'salute'},
      );
    });

    test('la vecchia visibilita\' della plancia vale lo stesso', () {
      expect(
        sezioniSpenteDai({'dm_dashboard_state': '{"visibility":{"ev":false}}'}),
        {'ev'},
      );
    });

    test('quello che non e\' scritto e\' acceso', () {
      expect(sezioniSpenteDai({}), isEmpty);
      expect(sezioniSpenteDai({'cd_sections': 'non json'}), isEmpty);
    });
  });

  test('le notifiche offrono solo le voci che il ponte offre', () {
    final stato = StatoDelleNotifiche.leggi({
      'categorie': {
        'urgenti': ['antifurto', 'allarmi', 'campanello'],
        'sicurezza': ['inserimenti', 'movimento'],
        'personalizzate': ['personalizzata'],
      },
    });
    expect(stato.categorieDaMostrare, {
      'urgenti': ['antifurto', 'allarmi', 'campanello'],
      'sicurezza': ['inserimenti', 'movimento'],
    });
    /* Un ponte di prima non lo dice: tutte. */
    expect(
      StatoDelleNotifiche.leggi({}).categorieDaMostrare,
      categorieDelleNotifiche,
    );
    /* E la copia sul telefono se le ricorda. */
    expect(
      StatoDelleNotifiche.leggi(stato.inJson()).categorieDaMostrare,
      stato.categorieDaMostrare,
    );
  });
}
