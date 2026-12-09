/// Backup e trasloco: la valigia di GdAHome, portata dal telefono.
///
/// La fa il ponte (`ponte/src/valigia.js`), chiusa con una parola che sceglie
/// chi la fa: le plance, le automazioni facili, gli storici dell'energia e
/// del clima, le foto delle stanze. Mai le chiavi, mai i telefoni abbinati,
/// mai i pannelli.
///
/// **E la porta il telefono.** Si fa la valigia, arriva qui a pezzi e si tiene
/// in una cartella dell'app; sulla casa nuova — o su questa, dopo un guaio —
/// si apre da qui. Cosi' il trasloco non vuole chiavette, condivisioni o
/// cartelle di rete: vuole il telefono che si ha in tasca, e la parola.
///
/// Sul filo va a pezzi da mezzo mega: il ponte non prende messaggi oltre un
/// mega (`ponte/src/presa.js`), e da fuori casa passa dal centralino.
library;

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:path_provider/path_provider.dart';

import '../ponte/filo.dart';

/// La parola piu' corta che il ponte accetta.
const parolaMinima = 8;

/// Quanto e' grande un pezzo, come lo taglia il ponte (`PEZZO`).
const pezzoDellaValigia = 512 * 1024;

/// Cosa c'e' in una valigia, detto dal ponte.
class DentroLaValigia {
  const DentroLaValigia({
    required this.fattaIl,
    this.versione = '',
    this.casa = '',
    this.file = const [],
    this.plance = 0,
    this.foto = 0,
  });

  factory DentroLaValigia.da(Object? detto) {
    final mappa = detto is Map ? detto : const {};
    return DentroLaValigia(
      fattaIl: DateTime.fromMillisecondsSinceEpoch(
        mappa['fattaIl'] is num ? (mappa['fattaIl'] as num).toInt() : 0,
      ),
      versione: mappa['versione'] is String ? mappa['versione'] as String : '',
      casa: mappa['casa'] is String ? mappa['casa'] as String : '',
      file: [
        for (final uno in (mappa['file'] is List ? mappa['file'] as List : []))
          if (uno is String) uno,
      ],
      plance: mappa['plance'] is num ? (mappa['plance'] as num).toInt() : 0,
      foto: mappa['foto'] is num ? (mappa['foto'] as num).toInt() : 0,
    );
  }

  final DateTime fattaIl;
  final String versione;
  final String casa;

  /// I file che ci sono dentro (`plancia.json`, `energia-di-casa.json`…).
  final List<String> file;
  final int plance;
  final int foto;

  Map<String, Object?> json() => {
    'fattaIl': fattaIl.millisecondsSinceEpoch,
    'versione': versione,
    'casa': casa,
    'file': file,
    'plance': plance,
    'foto': foto,
  };

  /// Se dentro ci sono gli storici (energia, clima, giornata).
  bool get conGliStorici => file.any(
    (uno) =>
        uno == 'energia-di-casa.json' ||
        uno == 'clima-storico.json' ||
        uno == 'giornata-di-casa.json',
  );

  bool get conLeAutomazioni => file.contains('automazioni.json');
}

/// Una valigia appena fatta, arrivata intera.
class ValigiaFatta {
  const ValigiaFatta({
    required this.dentro,
    required this.byte,
    this.lasciate = const [],
  });

  final DentroLaValigia dentro;
  final Uint8List byte;

  /// Le foto rimaste fuori perche' non c'era posto.
  final List<String> lasciate;
}

/// Lo sportello del ponte per la valigia.
class LaValigia {
  const LaValigia(this._filo);

  final Filo _filo;

  /// Il tempo per fare la valigia: chiudere con scrypt e comprimere le foto
  /// vuole qualche secondo su un Raspberry.
  static const _perFarla = Duration(seconds: 90);
  static const _perUnPezzo = Duration(seconds: 60);

  /// Fa la valigia e la porta qui, pezzo per pezzo. [quanto] dice a che
  /// punto si e', da 0 a 1.
  Future<ValigiaFatta> fai({
    required String parola,
    bool conLeFoto = true,
    void Function(double quanto)? quanto,
  }) async {
    final detto = await _filo.risultato({
      'type': 'ponte/valigia/fai',
      'parola': parola,
      'foto': conLeFoto,
    }, entro: _perFarla);
    if (detto is! Map) throw const FormatException('risposta senza valigia');
    final pezzi = detto['pezzi'] is num ? (detto['pezzi'] as num).toInt() : 0;
    final byte = detto['byte'] is num ? (detto['byte'] as num).toInt() : 0;
    if (pezzi < 1) throw const FormatException('una valigia senza pezzi');
    final tutta = BytesBuilder(copy: false);
    for (var quale = 0; quale < pezzi; quale += 1) {
      quanto?.call(quale / pezzi);
      final pezzo = await _filo.risultato({
        'type': 'ponte/valigia/pezzo',
        'quale': quale,
      }, entro: _perUnPezzo);
      if (pezzo is! Map || pezzo['dati'] is! String) {
        throw const FormatException('un pezzo della valigia non e\' arrivato');
      }
      tutta.add(base64Decode(pezzo['dati'] as String));
    }
    quanto?.call(1);
    final valigia = tutta.takeBytes();
    if (byte > 0 && valigia.length != byte) {
      throw const FormatException('la valigia non e\' arrivata intera');
    }
    return ValigiaFatta(
      dentro: DentroLaValigia.da(detto['riassunto']),
      byte: valigia,
      lasciate: [
        for (final una
            in (detto['lasciate'] is List
                ? detto['lasciate'] as List
                : const []))
          if (una is String) una,
      ],
    );
  }

  /// Porta una valigia alla casa, a pezzi. Non la apre ancora.
  Future<void> porta(Uint8List valigia, {void Function(double)? quanto}) async {
    final pezzi = (valigia.length / pezzoDellaValigia).ceil().clamp(1, 1 << 20);
    for (var quale = 0; quale < pezzi; quale += 1) {
      quanto?.call(quale / pezzi);
      final da = quale * pezzoDellaValigia;
      final a = (da + pezzoDellaValigia).clamp(0, valigia.length);
      await _filo.risultato({
        'type': 'ponte/valigia/porta',
        'quale': quale,
        'di': pezzi,
        'dati': base64Encode(Uint8List.sublistView(valigia, da, a)),
      }, entro: _perUnPezzo);
    }
    quanto?.call(1);
  }

  /// Cosa c'e' nella valigia portata, se la parola e' giusta.
  Future<DentroLaValigia> guarda(String parola) async => DentroLaValigia.da(
    await _filo.risultato({'type': 'ponte/valigia/guarda', 'parola': parola}),
  );

  /// Apre la valigia portata: la casa si riavvia, e al ritorno ha quello che
  /// c'era dentro. Dice se il riavvio e' partito.
  Future<bool> apri(String parola) async {
    final detto = await _filo.risultato({
      'type': 'ponte/valigia/apri',
      'parola': parola,
    }, entro: _perFarla);
    return detto is Map && detto['riavvio'] == true;
  }
}

/// Una valigia tenuta in questo telefono.
class UnaValigiaQui {
  const UnaValigiaQui({
    required this.id,
    required this.dentro,
    required this.byte,
  });

  final String id;
  final DentroLaValigia dentro;
  final int byte;
}

/// Le valigie tenute in questo telefono: una cartella dell'app, che gli altri
/// non vedono. Dentro sono chiuse con la loro parola, e la parola qui non
/// c'e'.
class ValigieDelTelefono {
  ValigieDelTelefono({Future<Directory> Function()? cartella})
    : _cartella = cartella ?? _diSerie;

  final Future<Directory> Function() _cartella;

  static Future<Directory> _diSerie() async =>
      Directory('${(await getApplicationSupportDirectory()).path}/valigie');

  /* Sincrone, e di proposito: sono un'etichetta e un file solo, e una
   * lettura sincrona non resta appesa a un orologio che non e' quello vero
   * (le prove dei widget vanno a tempo finto). */
  Future<Directory> _dove() async {
    final dove = await _cartella();
    if (!dove.existsSync()) dove.createSync(recursive: true);
    return dove;
  }

  /// Le valigie, la piu' nuova per prima.
  Future<List<UnaValigiaQui>> elenco() async {
    final dove = await _dove();
    final trovate = <UnaValigiaQui>[];
    for (final uno in dove.listSync()) {
      if (uno is! File || !uno.path.endsWith('.json')) continue;
      final id = uno.uri.pathSegments.last.replaceAll('.json', '');
      final valigia = File('${dove.path}/$id.gdav');
      if (!valigia.existsSync()) continue;
      try {
        trovate.add(
          UnaValigiaQui(
            id: id,
            dentro: DentroLaValigia.da(jsonDecode(uno.readAsStringSync())),
            byte: valigia.lengthSync(),
          ),
        );
      } catch (_) {
        /* Un'etichetta rovinata: la valigia non si mostra, e non si butta. */
      }
    }
    trovate.sort((a, b) => b.dentro.fattaIl.compareTo(a.dentro.fattaIl));
    return trovate;
  }

  Future<UnaValigiaQui> tieni(ValigiaFatta fatta) async {
    final dove = await _dove();
    final id = 'valigia-${fatta.dentro.fattaIl.millisecondsSinceEpoch}';
    File('${dove.path}/$id.gdav').writeAsBytesSync(fatta.byte, flush: true);
    File('${dove.path}/$id.json')
        .writeAsStringSync(jsonEncode(fatta.dentro.json()), flush: true);
    return UnaValigiaQui(id: id, dentro: fatta.dentro, byte: fatta.byte.length);
  }

  Future<Uint8List> leggi(String id) async =>
      File('${(await _dove()).path}/$id.gdav').readAsBytesSync();

  Future<void> togli(String id) async {
    final dove = await _dove();
    for (final estensione in ['gdav', 'json']) {
      final uno = File('${dove.path}/$id.$estensione');
      if (uno.existsSync()) uno.deleteSync();
    }
  }
}
