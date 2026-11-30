/// Le prove del collegamento: il pezzo che tiene insieme tutto.
///
/// Qui ci sono **due case finte accese insieme**, che e' l'unico modo di
/// provare davvero il cambio di istanza: che il filo della prima venga buttato
/// giu', che quello della seconda si apra, e che ognuna resti col suo segno.
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/licenza/licenza.dart';
import 'package:gdahome/ponte/indirizzo.dart';
import 'package:gdahome/ponte/presa.dart';
import 'package:gdahome/ponte/sonda.dart';

import '../licenza/gettoni_di_prova.dart';
import '../ponte/ponte_finto.dart';

void main() {
  late CassaforteInMemoria cassaforte;
  late ArchivioDelleCase archivio;
  late Collegamento collegamento;

  setUp(() async {
    cassaforte = CassaforteInMemoria();
    archivio = ArchivioDelleCase(cassaforte);
    await archivio.apri();
  });

  tearDown(() async => collegamento.chiudi());

  /// Una sonda che risponde «si'» solo agli indirizzi che le si dicono.
  Sonda sondaChe(Set<IndirizzoDelPonte> vivi, {List<Uri>? bussate}) => Sonda(
    attesa: const Duration(milliseconds: 200),
    vantaggio: const Duration(milliseconds: 40),
    bussa: (dove) async {
      bussate?.add(dove);
      return vivi.any((uno) => uno.salute == dove);
    },
  );

  test('senza case non c\'è niente da aprire', () async {
    collegamento = Collegamento(archivio: archivio, sonda: sondaChe({}));
    await collegamento.apri();
    expect(collegamento.comeVa, ComeVa.nessunaCasa);
    expect(collegamento.casa, isNull);
  });

  test('la casa attiva si apre, e lo stato arriva', () async {
    final ponte = await PonteFinto.alza();
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    ponte.entita = [PonteFinto.unaEntita('light.cucina', 'on', nome: 'Cucina')];

    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();

    expect(collegamento.comeVa, ComeVa.aperta);
    expect(collegamento.dentro, isTrue);
    expect(collegamento.daDove, DaDove.daDentro);
    /* Le entita' si leggono quando servono, non all'apertura. */
    expect(collegamento.stato!.pieno, isFalse);
    await collegamento.serveLaCasa();
    expect(collegamento.stato!.quante, 1);
    expect(collegamento.stato!['light.cucina']!.accesa, isTrue);
    await ponte.spegni();
  });

  test(
    'fuori casa si entra dall\'altro indirizzo, e la casa è la stessa',
    () async {
      /* Il ponte finto sta su un indirizzo solo; qui si finge che quello sia
     * l'indirizzo pubblico e che quello di rete locale non risponda — cioe'
     * esattamente la situazione di chi e' in ufficio. */
      final ponte = await PonteFinto.alza();
      final finto = IndirizzoDelPonte.leggi('192.168.99.99')!;
      await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: finto,
        daFuoriCasa: ponte.indirizzo,
      );

      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
      );
      await collegamento.apri();

      expect(collegamento.comeVa, ComeVa.aperta);
      expect(collegamento.daDove, DaDove.daFuori);
      expect(collegamento.filo!.approdoAdesso!.filo, ponte.indirizzo.filo);
      await ponte.spegni();
    },
  );

  test(
    'riabbinata, la casa si fa staccare il telefono di prima, una volta',
    () async {
      /* «Nei telefoni abbinati lo stesso telefono compare due volte.» */
      final ponte = await PonteFinto.alza();
      await archivio.aggiungi(
        nome: 'Casa',
        segno: 'segno-di-prima',
        identificativo: 'dm_prima',
        chiave: chiaveBuona,
        casaAlCentralino: 'casa_stessa',
        inCasa: ponte.indirizzo,
      );
      final casa = await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        casaAlCentralino: 'casa_stessa',
        inCasa: ponte.indirizzo,
      );
      expect(archivio.tutte.length, 1);
      expect(casa.haUnVecchioDaStaccare, isTrue);

      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
      );
      await collegamento.apri();
      await _finoA(() => !archivio.quella(casa.id)!.haUnVecchioDaStaccare);
      expect(ponte.sostituzioni.single['vecchio'], 'dm_prima');
      expect(ponte.sostituzioni.single['segno'], 'segno-di-prima');
      await ponte.spegni();
    },
  );

  test(
    'si dice alla casa che telefono e\' e di chi, una volta per apertura',
    () async {
      /* «Si aggiungi anche il modello del telefono, e il nome di chi e'.» */
      final ponte = await PonteFinto.alza();
      final casa = await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: ponte.indirizzo,
      );
      await archivio.segnaIlProprietario('Persona 1');
      var chieste = 0;
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
        comeSiPresenta: () async {
          chieste += 1;
          return {
            'marca': 'Samsung',
            'modello': 'Galaxy S24 Ultra',
            'proprietario': await archivio.proprietario(),
          };
        },
      );
      await collegamento.apri();
      await _finoA(() => ponte.presentazioni.isNotEmpty);
      final detto = ponte.presentazioni.single;
      expect(detto['modello'], 'Galaxy S24 Ultra');
      expect(detto['proprietario'], 'Persona 1');
      /* Gia' detto di chi e': niente foglio. */
      expect(collegamento.vuoleSapereDiChiE, isFalse);

      /* Riaprendo la stessa casa non si ridice. */
      await collegamento.apri(forza: true);
      await Future<void>.delayed(const Duration(milliseconds: 200));
      expect(ponte.presentazioni.length, 1);
      expect(chieste, 1);
      expect(archivio.quella(casa.id), isNotNull);
      await ponte.spegni();
    },
  );

  test('chi non ha mai detto di chi e\' il telefono se lo vede chiedere, e la '
      'risposta va alla casa', () async {
    final ponte = await PonteFinto.alza();
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
      comeSiPresenta: () async {
        final diChi = await archivio.proprietario();
        return {
          'modello': 'Pixel 9',
          if (diChi.isNotEmpty) 'proprietario': diChi,
        };
      },
    );
    await collegamento.apri();
    await _finoA(() => collegamento.vuoleSapereDiChiE);
    await _finoA(() => ponte.presentazioni.isNotEmpty);
    expect(ponte.presentazioni.single.containsKey('proprietario'), isFalse);

    /* «Più tardi»: non si scrive niente, e per stavolta basta. */
    await collegamento.rispostoDiChiE(null);
    expect(collegamento.vuoleSapereDiChiE, isFalse);
    expect(await archivio.proprietarioDetto(), isFalse);

    /* La risposta: si scrive, ripulita, e si ridice alla casa. */
    await collegamento.rispostoDiChiE('  Persona   1 ');
    expect(await archivio.proprietario(), 'Persona 1');
    await _finoA(() => ponte.presentazioni.length == 2);
    expect(ponte.presentazioni.last['proprietario'], 'Persona 1');
    await ponte.spegni();
  });

  test('in casa non si passa più dalla strada lunga: se la fa dire', () async {
    /* «Compare fuori casa quando in realtà sono in wifi e sono in casa.»
     *
     * L'indirizzo di casa il telefono lo sentiva dire una volta sola, dentro
     * il QR code, e non lo rinfrescava mai piu': chi abbina stando fuori non
     * ne sente nessuno, e chi l'ha abbinata in casa se lo tiene anche dopo
     * che il router, a un riavvio, gliene ha dato un altro. Poi si torna a
     * casa e si continua a fare il giro lungo — funziona, e si sente.
     *
     * Qui: due ponti, che sono la stessa casa vista da due strade. Quello di
     * casa sta su un indirizzo che l'app non conosce — quello che ha in
     * archivio non risponde piu', com'e' dopo un riavvio del router — e la
     * strada lunga risponde, come risponde sempre. */
    final inCasa = await PonteFinto.alza();
    final laStradaLunga = await PonteFinto.alza();
    laStradaLunga.indirizziDiCasa = [inCasa.indirizzo];
    final vecchio = IndirizzoDelPonte.leggi('192.168.99.99')!;
    final casa = await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: vecchio,
      daFuoriCasa: laStradaLunga.indirizzo,
    );

    /* La strada lunga risponde, ma con calma: e' la differenza vera fra un
     * giro per il mondo e due metri di Wi-Fi, ed e' quello che fa vincere la
     * strada corta appena si sa che c'e'. */
    collegamento = Collegamento(
      archivio: archivio,
      sonda: Sonda(
        attesa: const Duration(milliseconds: 400),
        vantaggio: const Duration(milliseconds: 40),
        bussa: (dove) async {
          if (dove == laStradaLunga.indirizzo.salute) {
            await Future<void>.delayed(const Duration(milliseconds: 150));
            return true;
          }
          return dove == inCasa.indirizzo.salute;
        },
      ),
    );
    await collegamento.apri();
    expect(
      collegamento.daDove,
      DaDove.daFuori,
      reason: 'l\'indirizzo che aveva non risponde più',
    );

    /* Adesso: la domanda sul filo, la bussata all'indirizzo che la casa ha
     * detto, e il filo riaperto da dentro. */
    /* Anche `dentro`: il filo lo segna un soffio dopo essersi aperto, e
     * sulle macchine di GitHub quel soffio a volte arrivava dopo la domanda. */
    await _finoA(
      () =>
          collegamento.daDove == DaDove.daDentro &&
          collegamento.comeVa == ComeVa.aperta &&
          collegamento.dentro,
    );
    expect(
      archivio.quella(casa.id)!.inCasa?.toString(),
      inCasa.indirizzo.toString(),
      reason: 'l\'indirizzo nuovo se lo tiene',
    );
    expect(collegamento.dentro, isTrue);
    await inCasa.spegni();
    await laStradaLunga.spegni();
  });

  test('la strada corta aspetta chi tiene il filo: un comando in viaggio non '
      'si trova il filo rifatto sotto', () async {
    /* «Dall'orologio funziona, ma non aggiorna lo stato», e a volte «La casa
     * non risponde» con la luce accesa lo stesso. Il telefono si sveglia in
     * tasca, entra dalla strada lunga, e un attimo dopo il collegamento
     * impara la strada di casa e rifa' il filo — proprio mentre il comando
     * dal polso ci sta passando sopra. Chi ha un comando in viaggio tiene il
     * filo (`tieniIlFilo`), e la strada corta si prende quando lo lascia.
     *
     * Due ponti, la stessa casa da due strade, come nella prova qui sopra. E
     * la casa e' Premium, che da fuori ci si entra per davvero: una Base da
     * fuori si riapre per un'altra ragione, la sua licenza. */
    final inCasa = await PonteFinto.alza();
    final laStradaLunga = await PonteFinto.alza();
    laStradaLunga.indirizziDiCasa = [inCasa.indirizzo];
    final gettone = await firmaUnGettone(origine: 'regalo', perSempre: true);
    for (final uno in [inCasa, laStradaLunga]) {
      uno.licenza = {
        'gettoni': {'gdahome': gettone},
      };
    }
    final casa = await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: IndirizzoDelPonte.leggi('192.168.99.99')!,
      daFuoriCasa: laStradaLunga.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      licenza: GestoreLicenza(chiave: chiaveDiProva),
      sonda: Sonda(
        attesa: const Duration(milliseconds: 400),
        vantaggio: const Duration(milliseconds: 40),
        bussa: (dove) async {
          if (dove == laStradaLunga.indirizzo.salute) {
            await Future<void>.delayed(const Duration(milliseconds: 150));
            return true;
          }
          return dove == inCasa.indirizzo.salute;
        },
      ),
    );
    final lascia = collegamento.tieniIlFilo();
    await collegamento.apri();
    expect(collegamento.daDove, DaDove.daFuori);
    final ilFilo = collegamento.filo;

    /* La strada di casa la impara lo stesso, e se la scrive: ma il filo
     * resta quello. */
    await _finoA(
      () =>
          archivio.quella(casa.id)!.inCasa?.toString() ==
          inCasa.indirizzo.toString(),
    );
    await Future<void>.delayed(const Duration(milliseconds: 300));
    expect(identical(collegamento.filo, ilFilo), isTrue);
    expect(collegamento.dentro, isTrue);
    expect(collegamento.daDove, DaDove.daFuori);
    expect(inCasa.collegamenti, 0);

    /* Lasciato, la prende. */
    lascia();
    await _finoA(
      () =>
          collegamento.daDove == DaDove.daDentro &&
          collegamento.comeVa == ComeVa.aperta &&
          collegamento.dentro,
    );
    expect(inCasa.collegamenti, 1);
    await inCasa.spegni();
    await laStradaLunga.spegni();
  });

  test('tornati a casa dal centralino, se la strada di casa risponde ci si '
      'torna anche quando l\'indirizzo è quello di sempre', () async {
    /* L'ultima volta si e' entrati dal centralino, e allora il centralino
     * parte senza ritardo (`sonda.dart`): fuori casa e' quello che si vuole.
     * Ma tornati a casa la rete puo' rispondere un soffio dopo di lui — il
     * telefono che si riaggancia al Wi-Fi — e il centralino vince la corsa.
     * L'indirizzo di casa pero' e' quello che si sapeva: prima qui si
     * tornava e basta, e si restava sul giro lungo, in casa, fino al filo
     * dopo — che ripartiva di nuovo senza ritardo. */
    final ponte = await PonteFinto.alza();
    ponte.indirizziDiCasa = [ponte.indirizzo];
    final centralino = IndirizzoDelCentralino.leggi(
      'wss://centralino.esempio.it',
    )!;
    final casa = await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
      centralino: centralino,
      casaAlCentralino: 'casa_00112233445566778899aabbccddeeff',
      approdoIniziale: DaDove.dalCentralino,
    );

    collegamento = Collegamento(
      archivio: archivio,
      /* Il centralino porta alla stessa casa: qui e' lo stesso ponte finto,
       * visto da un'altra strada. */
      apriLaPresa: (dove) => PresaSuWebSocket.apri(
        dove.host == centralino.salute.host ? ponte.indirizzo.filo : dove,
      ),
      sonda: Sonda(
        attesa: const Duration(seconds: 1),
        vantaggio: const Duration(milliseconds: 400),
        bussa: (dove) async {
          if (dove == centralino.salute) return true;
          if (dove == ponte.indirizzo.salute) {
            /* Il Wi-Fi appena ritrovato: risponde, ma non per primo. */
            await Future<void>.delayed(const Duration(milliseconds: 150));
            return true;
          }
          return false;
        },
      ),
    );
    await collegamento.apri();
    expect(
      collegamento.daDove,
      DaDove.dalCentralino,
      reason: 'l\'ultima volta era da lì, e parte senza aspettare',
    );

    await _finoA(
      () =>
          collegamento.daDove == DaDove.daDentro &&
          collegamento.comeVa == ComeVa.aperta,
    );
    expect(
      archivio.quella(casa.id)!.ultimoApprodo,
      DaDove.daDentro,
      reason: 'la volta dopo il centralino riparte col suo ritardo',
    );
    await ponte.spegni();
  });

  test('un ponte che non sa dire dove sta non cambia niente', () async {
    /* Un add-on di prima quel comando non lo conosce: si resta dove si e', e
     * quello che si sapeva non si cancella. */
    final ponte = await PonteFinto.alza();
    ponte.indirizziDiCasa = null;
    final casa = await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      daFuoriCasa: ponte.indirizzo,
    );

    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
      /* Qui si prova la strada, non la licenza: senza chiave, la casa e'
       * Premium come oggi, qualunque sia la chiave dell'app. */
      licenza: GestoreLicenza(chiave: ''),
    );
    await collegamento.apri();
    await Future<void>.delayed(const Duration(milliseconds: 120));

    expect(collegamento.daDove, DaDove.daFuori);
    expect(archivio.quella(casa.id)!.inCasa, isNull);
    await ponte.spegni();
  });

  test(
    'dove si è entrati si ricorda, per provarlo per primo la volta dopo',
    () async {
      final ponte = await PonteFinto.alza();
      final finto = IndirizzoDelPonte.leggi('192.168.99.99')!;
      final casa = await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: finto,
        daFuoriCasa: ponte.indirizzo,
      );

      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
      );
      await collegamento.apri();

      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(archivio.quella(casa.id)!.ultimoApprodo, DaDove.daFuori);
      await ponte.spegni();
    },
  );

  test(
    'si passa da una casa all\'altra: il primo filo cade, il secondo si apre',
    () async {
      final mia = await PonteFinto.alza();
      final loro = await PonteFinto.alza();
      mia.entita = [
        PonteFinto.unaEntita('light.cucina', 'on', nome: 'Cucina mia'),
      ];
      loro.entita = [
        PonteFinto.unaEntita('light.salotto', 'off', nome: 'Salotto loro'),
        PonteFinto.unaEntita('light.bagno', 'off', nome: 'Bagno loro'),
      ];

      final casaMia = await archivio.aggiungi(
        nome: 'Casa mia',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: mia.indirizzo,
      );
      final casaLoro = await archivio.aggiungi(
        nome: 'Dai miei',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: loro.indirizzo,
      );

      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({mia.indirizzo, loro.indirizzo}),
      );

      await collegamento.cambiaCasa(casaMia.id);
      await collegamento.serveLaCasa();
      expect(collegamento.casa!.nome, 'Casa mia');
      expect(collegamento.stato!.quante, 1);
      expect(mia.prese.length, 1);

      await collegamento.cambiaCasa(casaLoro.id);
      await collegamento.serveLaCasa();
      expect(collegamento.casa!.nome, 'Dai miei');
      expect(collegamento.stato!.quante, 2);
      expect(collegamento.stato!['light.salotto'], isNotNull);
      expect(
        collegamento.stato!['light.cucina'],
        isNull,
        reason: 'la casa di prima è sparita',
      );

      /* Il filo della prima casa deve essere caduto: due fili aperti insieme
     * vorrebbero dire due sottoscrizioni vive e due case che arrivano
     * mescolate. */
      await _finoA(() => mia.prese.isEmpty);
      expect(archivio.attiva!.id, casaLoro.id);

      await mia.spegni();
      await loro.spegni();
    },
  );

  test('a riposo il filo si chiude, e al risveglio torna', () async {
    /* Con l'app non davanti — il telefono in tasca, la scheda del browser
     * dietro le altre — la casa continuava a mandare i suoi eventi, e da
     * fuori ognuno e' una richiesta che il centralino fa pagare. Ore di
     * eventi che nessuno guardava. Adesso il filo si chiude, e torna appena
     * si torna a guardare. */
    final ponte = await PonteFinto.alza();
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();
    expect(collegamento.dentro, isTrue);
    expect(ponte.prese, hasLength(1));

    await collegamento.riposa();
    expect(collegamento.aRiposo, isTrue);
    expect(collegamento.dentro, isFalse);
    /* Il ponte se ne accorge: la presa non c'e' piu', e con lei il filo che
     * teneva aperto con Home Assistant. */
    await _finoA(() => ponte.prese.isEmpty);

    /* E non riprova da solo: aspetta che qualcuno torni a guardare. Se
     * riprovasse, il risparmio sarebbe finto. */
    await Future<void>.delayed(const Duration(milliseconds: 300));
    expect(ponte.prese, isEmpty);

    collegamento.sveglia();
    await _finoA(() => collegamento.dentro, entro: const Duration(seconds: 5));
    expect(collegamento.aRiposo, isFalse);
    expect(ponte.prese, hasLength(1));
    await ponte.spegni();
  });

  test('a riposo si chiude il filo, non la plancia: al ritorno è ancora lì', () async {
    /* «Tempo di caricamento app lentissimo.» Ogni ritorno dopo mezzo minuto in
     * tasca il filo si riapre — ed e' giusto — ma insieme si dimenticava dove
     * stava la plancia: chi la disegna buttava via la pagina, scriveva
     * «Cerco la plancia…», e la rifaceva da capo. La casa pero' era la
     * stessa, e la plancia pure. */
    final ponte = await PonteFinto.alza();
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();
    await _finoA(() => collegamento.pannelloLetto);
    final base = collegamento.pannello!.base;
    int quanteDomande() =>
        ponte.arrivati.where((m) => m['type'] == 'ponte/plancia').length;
    expect(quanteDomande(), 1);

    /* Chi disegna guarda questo a ogni avviso: se in mezzo diventa falso, la
     * pagina se ne va. */
    final visti = <bool>[];
    final ascolto = collegamento.cambiamenti.listen(
      (_) => visti.add(collegamento.pannelloLetto),
    );

    await collegamento.riposa();
    expect(collegamento.dentro, isFalse);
    expect(collegamento.pannelloLetto, isTrue);
    expect(collegamento.pannello?.base, base);

    collegamento.sveglia();
    /* Al ritorno la plancia si richiede lo stesso: puo' essere cambiata
     * mentre si era via, e un permesso tolto deve valere. */
    await _finoA(
      () => collegamento.comeVa == ComeVa.aperta && quanteDomande() == 2,
      entro: const Duration(seconds: 5),
    );
    await _finoA(() => collegamento.pannelloLetto);
    expect(collegamento.pannello?.base, base);
    expect(
      visti,
      isNot(contains(false)),
      reason: 'per un momento non si sapeva dove fosse: la pagina se ne andava',
    );

    /* Lo stesso quando si rifa' il filo apposta, tirando giu' per aggiornare:
     * la casa e' la stessa. */
    visti.clear();
    await collegamento.apri(forza: true);
    await _finoA(() => quanteDomande() == 3);
    expect(visti, isNot(contains(false)));
    expect(collegamento.pannello?.base, base);

    await ascolto.cancel();
    await ponte.spegni();
  });

  test('cambiando casa, la plancia di prima si dimentica', () async {
    /* L'altra meta' della regola: un'altra casa ha un'altra plancia, e quella
     * di prima non deve restare a schermo nemmeno per un momento. */
    final mia = await PonteFinto.alza();
    final loro = await PonteFinto.alza();
    loro.planciaDelPonte = PonteFinto.planciaNelPonte(
      base: '/dashboardmodern_static/loro5678',
    );
    final casaMia = await archivio.aggiungi(
      nome: 'Casa mia',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: mia.indirizzo,
    );
    final casaLoro = await archivio.aggiungi(
      nome: 'Dai miei',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: loro.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({mia.indirizzo, loro.indirizzo}),
    );
    await collegamento.cambiaCasa(casaMia.id);
    await _finoA(() => collegamento.pannelloLetto);
    expect(collegamento.pannello!.base, '/dashboardmodern_static/ponte1234');

    final visti = <(String?, bool)>[];
    final ascolto = collegamento.cambiamenti.listen(
      (_) => visti.add((collegamento.casa?.id, collegamento.pannelloLetto)),
    );
    await collegamento.cambiaCasa(casaLoro.id);
    await _finoA(() => collegamento.pannelloLetto);

    expect(collegamento.pannello!.base, '/dashboardmodern_static/loro5678');
    expect(visti.first, (
      casaLoro.id,
      false,
    ), reason: 'la casa nuova comincia senza la plancia di quella vecchia');
    await ascolto.cancel();
    await mia.spegni();
    await loro.spegni();
  });

  test(
    'se il filo cade mentre si chiede, la plancia che si sapeva resta',
    () async {
      /* Una domanda senza risposta non e' un «qui la plancia non c'e'»: prima
     * lo diventava, e la schermata buttava via la pagina per scrivere che
     * l'add-on non ha la plancia — proprio mentre la plancia c'era. */
      final ponte = await PonteFinto.alza();
      await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: ponte.indirizzo,
      );
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
      );
      await collegamento.apri();
      await _finoA(() => collegamento.pannelloLetto);
      final prima = collegamento.pannello;
      expect(prima, isNotNull);

      /* La casa smette di rispondere, e mentre si aspetta il filo cade. */
      ponte.muto = true;
      final chiesta = collegamento.rileggiLaPlancia();
      await _finoA(
        () =>
            ponte.arrivati.where((m) => m['type'] == 'ponte/plancia').length ==
            2,
      );
      await ponte.buttaGiu();
      await chiesta;

      expect(collegamento.pannelloLetto, isTrue);
      expect(collegamento.pannello, same(prima));
      await ponte.spegni();
    },
  );

  test('quando il filo torna su da solo, l\'app se ne accorge', () async {
    /* Il difetto si vedeva solo dalla seconda volta in poi: la prima ci
     * pensa l'apertura, e dalla seconda nessuno rimetteva lo stato a posto.
     * L'app restava a «sto cercando la casa» su un filo che intanto
     * funzionava — la plancia dentro il riquadro andava, e la riga sopra
     * diceva di no. */
    final ponte = await PonteFinto.alza();
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );

    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();
    expect(collegamento.comeVa, ComeVa.aperta);

    /* La casa chiude il filo: si dice che si sta ricollegando. */
    for (final presa in [...ponte.prese]) {
      await presa.chiudi();
    }
    await _finoA(() => collegamento.comeVa == ComeVa.inCammino);
    expect(collegamento.comeVa, ComeVa.inCammino);

    /* E quando il filo si rialza da solo, si torna aperti. */
    await _finoA(
      () => collegamento.comeVa == ComeVa.aperta,
      entro: const Duration(seconds: 10),
    );
    expect(collegamento.dentro, isTrue);

    await collegamento.chiudi();
    await ponte.spegni();
  });

  test('se la prima apertura non va, dopo le cadute si dicono lo stesso, e '
      'ai ritorni la plancia si rilegge', () async {
    /* La prima bussata della mattina trova la casa che si sta riavviando.
     * Il filo poi entra da solo — e da li', prima, l'ascoltatore di chi
     * riprende aveva preso il posto di quello di sempre: le cadute dopo non
     * cambiavano piu' lo stato, e i ritorni non rileggevano piu' niente. */
    final ponte = await PonteFinto.alza();
    ponte.chiudeSubitoDicendo = 'casa non collegata';
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();
    expect(collegamento.comeVa, ComeVa.irraggiungibile);

    /* La casa torna, e il filo entra da solo: si riprende. */
    ponte.chiudeSubitoDicendo = null;
    collegamento.sveglia();
    await _finoA(
      () => collegamento.comeVa == ComeVa.aperta,
      entro: const Duration(seconds: 10),
    );
    int lettureDellaPlancia() =>
        ponte.arrivati.where((m) => m['type'] == 'ponte/plancia').length;
    await _finoA(() => lettureDellaPlancia() >= 1);
    final lettePrima = lettureDellaPlancia();

    /* La casa si riavvia di nuovo: si dice che ci si sta ricollegando. */
    for (final presa in [...ponte.prese]) {
      await presa.chiudi();
    }
    await _finoA(() => collegamento.comeVa == ComeVa.inCammino);

    /* E al ritorno si torna aperti, e la plancia si rilegge. */
    collegamento.sveglia();
    await _finoA(
      () => collegamento.comeVa == ComeVa.aperta,
      entro: const Duration(seconds: 10),
    );
    await _finoA(() => lettureDellaPlancia() > lettePrima);
    expect(collegamento.dentro, isTrue);
    await ponte.spegni();
  });

  test('il riposo e il risveglio uno dietro l\'altro non lasciano l\'app '
      'senza il suo filo', () async {
    /* L'app che va in tasca e torna davanti nello stesso mezzo secondo. La
     * chiusura del riposo, finendo, vuotava il posto del filo — anche se nel
     * frattempo ci si era messo quello nuovo del risveglio. Il filo nuovo
     * restava vivo, e la casa lo vedeva collegato; l'app non lo aveva piu'. */
    final ponte = await PonteFinto.alza();
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();
    expect(collegamento.dentro, isTrue);

    /* Il risveglio arriva un attimo dopo il riposo: qualche giro, piu' o
     * meno, a seconda di quanto ci mette la chiusura. Si prova con tutti. */
    for (var giri = 0; giri < 7; giri += 1) {
      /* Chi ascolta la casa — le notifiche, il campanello, la console — e'
       * sottoscritto al filo, e chiudere un filo con chi ascolta richiede
       * qualche giro in piu': e' li' che l'apertura nuova sorpassava. */
      for (var quale = 0; quale < 3; quale += 1) {
        final eventi = await collegamento.filo!.sottoscrivi({
          'type': 'subscribe_events',
          'event_type': 'ascolto_$quale',
        });
        eventi.listen((_) {});
      }

      final riposo = collegamento.riposa();
      for (var giro = 0; giro < giri; giro += 1) {
        await Future<void>.value();
      }
      collegamento.sveglia();
      await riposo;

      await _finoA(
        () => collegamento.comeVa == ComeVa.aperta && collegamento.dentro,
        entro: const Duration(seconds: 5),
      );
      /* E resta cosi': nessuno torna a dire «in cammino» sopra la casa
       * aperta, e il filo e' uno solo. */
      await Future<void>.delayed(const Duration(milliseconds: 100));
      expect(collegamento.comeVa, ComeVa.aperta, reason: 'giri: $giri');
      expect(collegamento.dentro, isTrue, reason: 'giri: $giri');
      expect(collegamento.aRiposo, isFalse);
      await _finoA(() => ponte.prese.length == 1);
    }
    await ponte.spegni();
  });

  test('un segno rifiutato lo dice, e non finge di riprovare', () async {
    final ponte = await PonteFinto.alza();
    ponte.accettaIlSegno = false;
    await archivio.aggiungi(
      nome: 'Casa',
      segno: 'un segno vecchio',
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );

    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();

    expect(collegamento.comeVa, ComeVa.segnoScaduto);
    expect(collegamento.perche, isNotNull);
    await ponte.spegni();
  });

  test(
    'una casa che non risponde lo dice, ma i tentativi vanno avanti',
    () async {
      final finto = IndirizzoDelPonte.leggi('192.168.99.99')!;
      await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: finto,
      );

      collegamento = Collegamento(archivio: archivio, sonda: sondaChe({}));
      await collegamento.apri();

      expect(collegamento.comeVa, ComeVa.irraggiungibile);
      expect(collegamento.perche, contains('solo dalla sua rete'));
    },
  );

  test('dimenticare la casa aperta apre quella che resta', () async {
    final uno = await PonteFinto.alza();
    final due = await PonteFinto.alza();
    final prima = await archivio.aggiungi(
      nome: 'Prima',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: uno.indirizzo,
    );
    final seconda = await archivio.aggiungi(
      nome: 'Seconda',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: due.indirizzo,
    );

    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({uno.indirizzo, due.indirizzo}),
    );
    await collegamento.cambiaCasa(seconda.id);
    expect(collegamento.casa!.id, seconda.id);

    await collegamento.dimentica(seconda.id);
    expect(archivio.tutte.length, 1);
    expect(collegamento.casa!.id, prima.id);
    expect(collegamento.comeVa, ComeVa.aperta);

    await uno.spegni();
    await due.spegni();
  });

  bool smesso(PonteFinto ponte) =>
      ponte.chieste.any((una) => una['type'] == 'ponte/notifiche/togli');

  test('dimenticata, la casa aperta smette di mandare notifiche', () async {
    /* «Non ho più la casa associata su app ma mi arrivano notifiche»: il
     * telefono dimenticava la casa e la casa non lo sapeva. */
    final ponte = await PonteFinto.alza();
    final casa = await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();
    expect(collegamento.comeVa, ComeVa.aperta);

    await collegamento.dimentica(casa.id);
    expect(smesso(ponte), isTrue);
    expect(archivio.tutte, isEmpty);

    await ponte.spegni();
  });

  test(
    'dimenticata una casa che non e\' quella aperta, la si saluta da lontano',
    () async {
      final mia = await PonteFinto.alza();
      final altra = await PonteFinto.alza();
      final casaMia = await archivio.aggiungi(
        nome: 'Casa mia',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: mia.indirizzo,
      );
      final casaAltra = await archivio.aggiungi(
        nome: 'Al mare',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: altra.indirizzo,
      );
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({mia.indirizzo, altra.indirizzo}),
      );
      await collegamento.cambiaCasa(casaMia.id);

      await collegamento.dimentica(casaAltra.id);
      /* Tolta subito dall'elenco: il saluto non fa aspettare la pagina. */
      expect(archivio.tutte.map((una) => una.id), [casaMia.id]);
      await _finoA(() => smesso(altra), entro: const Duration(seconds: 10));
      /* La casa aperta resta com'era, e a lei non si e' detto niente. */
      expect(collegamento.casa!.id, casaMia.id);
      expect(smesso(mia), isFalse);

      await mia.spegni();
      await altra.spegni();
    },
  );

  test(
    'una casa senza nessuna strada si fa riabbinare, e non si bussa a vuoto',
    () async {
      /* Non e' «nessuna casa»: la casa nell'elenco c'e', e sparirebbe dallo
     * schermo senza spiegazioni. E non e' nemmeno «non raggiungibile», che
     * vorrebbe dire «riprova fra un po'»: qui non c'e' niente da riprovare,
     * non si sa piu' dove sia. L'unica cosa vera da dire e' che va riabbinata,
     * ed e' un QR code da inquadrare. */
      await archivio.aggiungi(
        nome: 'Orfana',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
      );
      final bussate = <Uri>[];
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({}, bussate: bussate),
      );

      await collegamento.apri();

      expect(collegamento.comeVa, ComeVa.segnoScaduto);
      expect(collegamento.perche, contains('riabbinala'));
      expect(bussate, isEmpty);
    },
  );

  test('dove sta la plancia arriva dopo la casa', () async {
    final ponte = await PonteFinto.alza();
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );

    await collegamento.apri();
    expect(collegamento.comeVa, ComeVa.aperta);
    await _finoA(() => collegamento.pannelloLetto);

    expect(collegamento.pannello, isNotNull);
    expect(collegamento.pannello!.base, '/dashboardmodern_static/ponte1234');
    expect(collegamento.pannello!.profilo, 'primary');
    expect(
      ponte.arrivati.where((m) => m['type'] == 'ponte/plancia'),
      hasLength(1),
    );

    /* Rileggerla — dopo un aggiornamento del ponte — chiede di nuovo, e
     * vede l'impronta nuova. */
    ponte.planciaDelPonte = PonteFinto.planciaNelPonte(
      base: '/dashboardmodern_static/def456',
    );
    await collegamento.rileggiLaPlancia();
    expect(collegamento.pannello!.base, '/dashboardmodern_static/def456');
    await ponte.spegni();
  });

  /* «Si risolve togliendo corrente al tablet e riaccendendo»: dalla console
   * si aggiunge una plancia, o se ne toglie una, e il tablet a muro — sempre
   * acceso — non se ne accorgeva, perche' l'elenco si leggeva solo
   * collegandosi. Il menu che si apre e la plancia che si ricarica ora lo
   * richiedono ([Collegamento.rileggiLaPlancia]); qui si prova che la
   * rilettura porta l'elenco nuovo, in tutti e due i versi. */
  test(
    'una plancia aggiunta o tolta dalla console si vede rileggendo',
    () async {
      final ponte = await PonteFinto.alza();
      await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: ponte.indirizzo,
      );
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
      );
      await collegamento.apri();
      await _finoA(() => collegamento.pannelloLetto);
      expect(collegamento.pannello!.piuDiUna, isFalse);

      ponte.plance.add({
        'profilo': 'plancia4',
        'titolo': 'Plancia4',
        'istanza': 'gdahome_plancia4',
        'primaria': false,
        'creata_il': 1,
      });
      await collegamento.rileggiLaPlancia();
      expect(collegamento.pannello!.piuDiUna, isTrue);
      expect(collegamento.plance.map((una) => una.titolo), [
        'GdAHome',
        'Plancia4',
      ]);

      ponte.plance.removeWhere((una) => una['profilo'] == 'plancia4');
      await collegamento.rileggiLaPlancia();
      expect(collegamento.pannello!.piuDiUna, isFalse);
      await ponte.spegni();
    },
  );

  test('una casa senza plancia lo dice, e resta aperta', () async {
    final ponte = await PonteFinto.alza();
    ponte.planciaDelPonte = null;
    ponte.pannelli = null;
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );

    await collegamento.apri();
    await _finoA(() => collegamento.pannelloLetto);

    expect(collegamento.comeVa, ComeVa.aperta);
    expect(collegamento.pannello, isNull);
    expect(collegamento.stato, isNotNull);
    await ponte.spegni();
  });

  test('una casa abbinata prima delle chiavi si fa riabbinare', () async {
    /* Il ponte adesso vuole la stretta di mano cifrata: una casa abbinata
     * prima non parla piu' con nessuno, e nasconderlo vorrebbe dire una
     * rotella che gira per sempre. */
    final ponte = await PonteFinto.alza();
    await archivio.aggiungi(
      nome: 'Vecchia',
      segno: segnoBuono,
      inCasa: ponte.indirizzo,
    );
    final bussate = <Uri>[];
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}, bussate: bussate),
    );

    await collegamento.apri();

    expect(collegamento.comeVa, ComeVa.segnoScaduto);
    expect(collegamento.perche, contains('va riabbinata'));
    expect(
      bussate,
      isEmpty,
      reason: 'non si bussa con una chiave che non c\'è',
    );
    await ponte.spegni();
  });

  test('la plancia scelta si ricorda, e si ricorda per casa', () async {
    final ponte = await PonteFinto.alza();
    ponte.unaPlanciaInPiu('Casa al mare');
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
      /* Qui si prova la strada, non la licenza: senza chiave, la casa e'
       * Premium come oggi, qualunque sia la chiave dell'app. */
      licenza: GestoreLicenza(chiave: ''),
    );
    await collegamento.apri();
    await _finoA(() => collegamento.pannelloLetto);

    /* Chi non ha mai scelto niente apre la prima: e' la risposta di sempre,
     * e chi ha aggiornato l'app non si accorge di niente. */
    expect(collegamento.plance, hasLength(2));
    expect(collegamento.planciaScelta, 'primary');
    expect(collegamento.pannello!.piuDiUna, isTrue);

    await collegamento.cambiaPlancia('casa-al-mare');
    expect(collegamento.planciaScelta, 'casa-al-mare');
    expect(collegamento.pannello!.titolo, 'Casa al mare');
    /* Ricordata **nella casa**, non fra le impostazioni dell'app: chi ha una
     * plancia al mare e una in citta' non vuole che cambiando casa gli resti
     * quella di prima. */
    final id = collegamento.casa!.id;
    expect(archivio.quella(id)!.plancia, 'casa-al-mare');

    /* E si riapre su quella. */
    await collegamento.chiudi();
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
      /* Qui si prova la strada, non la licenza: senza chiave, la casa e'
       * Premium come oggi, qualunque sia la chiave dell'app. */
      licenza: GestoreLicenza(chiave: ''),
    );
    await collegamento.apri();
    await _finoA(() => collegamento.pannelloLetto);
    expect(collegamento.planciaScelta, 'casa-al-mare');

    /* Tornare alla prima non lascia niente scritto: se no, il giorno che
     * quella plancia non c'e' piu' si chiederebbe per sempre una cosa che
     * non esiste. */
    await collegamento.cambiaPlancia('primary');
    expect(collegamento.planciaScelta, 'primary');
    expect(archivio.quella(id)!.plancia, isNull);

    await ponte.spegni();
  });

  test('una plancia tolta da un altro telefono non blocca l\'app', () async {
    final ponte = await PonteFinto.alza();
    ponte.unaPlanciaInPiu('Casa al mare');
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
      /* Qui si prova la strada, non la licenza: senza chiave, la casa e'
       * Premium come oggi, qualunque sia la chiave dell'app. */
      licenza: GestoreLicenza(chiave: ''),
    );
    await collegamento.apri();
    await _finoA(() => collegamento.pannelloLetto);
    await collegamento.cambiaPlancia('casa-al-mare');
    final id = collegamento.casa!.id;
    expect(archivio.quella(id)!.plancia, 'casa-al-mare');

    /* Adesso quella plancia non c'e' piu'. Si riapre l'app. */
    ponte.plance.removeWhere((una) => una['profilo'] == 'casa-al-mare');
    await collegamento.chiudi();
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
      /* Qui si prova la strada, non la licenza: senza chiave, la casa e'
       * Premium come oggi, qualunque sia la chiave dell'app. */
      licenza: GestoreLicenza(chiave: ''),
    );
    await collegamento.apri();
    await _finoA(() => collegamento.pannelloLetto);

    /* Si apre la prima, e non una schermata vuota. */
    expect(collegamento.pannello, isNotNull);
    expect(collegamento.planciaScelta, 'primary');
    expect(collegamento.plance, hasLength(1));

    await ponte.spegni();
  });
  test('togliere il permesso vale subito, senza riaprire l\'app', () async {
    /* Il cancello si e' visto valere «solo alla prossima apertura da zero»,
       * e non bastava: l'app chiedeva la plancia una volta e poi la teneva,
       * anche quando il filo cadeva e tornava — che e' quello che fa un
       * add-on quando si aggiorna. Chi perdeva il permesso continuava a
       * vedere la plancia. */
    final ponte = await PonteFinto.alza();
    await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );

    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();
    await _finoA(() => collegamento.pannelloLetto);
    expect(collegamento.pannello, isNotNull, reason: 'prima la vedeva');

    /* Adesso quella plancia non e' piu' sua. */
    ponte.nientePerTe = true;
    await ponte.buttaGiu();
    await _finoA(() => collegamento.nessunaPlanciaPerMe);

    expect(collegamento.pannello, isNull, reason: 'e non la vede più');
    await ponte.spegni();
  });

  test(
    'se non ci sono plance per questa utenza, il collegamento lo dice',
    () async {
      /* La casa e' aperta, le entita' ci sono, e la plancia no: non perche'
       * manchi, ma perche' e' di un altro. Sono due cose diverse e la
       * schermata le dice in due modi diversi, percio' il collegamento le
       * tiene separate. */
      final ponte = await PonteFinto.alza();
      await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: ponte.indirizzo,
      );
      ponte.nientePerTe = true;

      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
      );
      await collegamento.apri();
      await collegamento.rileggiLaPlancia();

      expect(collegamento.comeVa, ComeVa.aperta, reason: 'la casa è aperta');
      expect(collegamento.pannello, isNull);
      expect(collegamento.nessunaPlanciaPerMe, isTrue);
      await ponte.spegni();
    },
  );

  test(
    'il legame si scrive nell\'archivio, e alla riapertura si pretende',
    () async {
      final ponte = await PonteFinto.alza();
      final casa = await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: ponte.indirizzo,
      );
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
      );
      await collegamento.apri();
      expect(collegamento.comeVa, ComeVa.aperta);
      await _finoA(() => archivio.quella(casa.id)!.legata);
      await collegamento.chiudi();

      /* L'app si riapre, e chi sta in mezzo toglie il legame alla prima
       * stretta: la casa non si apre. */
      final riaperto = ArchivioDelleCase(cassaforte);
      await riaperto.apri();
      expect(riaperto.quella(casa.id)!.legata, isTrue);
      ponte.conosceIlLegame = false;
      collegamento = Collegamento(
        archivio: riaperto,
        sonda: sondaChe({ponte.indirizzo}),
      );
      await collegamento.apri();
      expect(collegamento.comeVa, isNot(ComeVa.aperta));
      expect(collegamento.dentro, isFalse);
      expect(collegamento.filo!.legameVisto, isTrue);
      await ponte.spegni();
    },
  );

  test('una casa di prima, che non lega, si apre come sempre', () async {
    final ponte = await PonteFinto.alza()
      ..conosceIlLegame = false;
    final casa = await archivio.aggiungi(
      nome: 'Casa',
      segno: segnoBuono,
      identificativo: chiBuono,
      chiave: chiaveBuona,
      inCasa: ponte.indirizzo,
    );
    collegamento = Collegamento(
      archivio: archivio,
      sonda: sondaChe({ponte.indirizzo}),
    );
    await collegamento.apri();
    expect(collegamento.comeVa, ComeVa.aperta);
    expect(archivio.quella(casa.id)!.legata, isFalse);
    await ponte.spegni();
  });
}

Future<void> _finoA(
  bool Function() condizione, {
  Duration entro = const Duration(seconds: 3),
}) async {
  final fine = DateTime.now().add(entro);
  while (DateTime.now().isBefore(fine)) {
    if (condizione()) return;
    await Future<void>.delayed(const Duration(milliseconds: 10));
  }
  throw StateError('l\'attesa è scaduta');
}
