/// Persone e permessi: chi entra in questa casa, e gli ospiti.
///
/// Chi puo' cosa lo decide il ponte (`ponte/src/le-persone.js`): qui si
/// chiede l'elenco e si portano i quattro gesti di chi amministra — invitare
/// un ospite, togliere un invito, staccare un telefono — e nient'altro. Una
/// regola scritta anche qui sarebbe una seconda regola, e prima o poi
/// direbbe una cosa diversa dalla prima.
///
/// I ruoli sono tre, e due li dice Home Assistant:
///   * **amministratore** — chi in Home Assistant e' proprietario o
///     amministratore;
///   * **famiglia** — tutti gli altri utenti di Home Assistant;
///   * **ospite** — un telefono entrato con un invito: dietro c'e' un utente
///     di Home Assistant che non amministra, e in piu' una scadenza e i
///     permessi dell'invito (antifurto, serrature, telecamere: chiusi se
///     l'invito non li apre).
library;

import 'dart:convert';
import 'dart:typed_data';

import '../ponte/filo.dart';

/// I permessi che un invito puo' aprire, nell'ordine in cui si mostrano.
const permessiDegliOspiti = ['antifurto', 'serrature', 'telecamere'];

/// Il ruolo di un telefono in questa casa.
enum Ruolo {
  amministratore,
  famiglia,
  ospite,

  /// Un telefono abbinato prima che il ponte sapesse di chi era, o il cui
  /// utente non c'e' piu' in Home Assistant.
  sconosciuto;

  static Ruolo da(Object? detto) => switch (detto) {
    'amministratore' => Ruolo.amministratore,
    'famiglia' => Ruolo.famiglia,
    'ospite' => Ruolo.ospite,
    _ => Ruolo.sconosciuto,
  };
}

/// Un telefono abbinato a questa casa.
class UnaPersona {
  const UnaPersona({
    required this.id,
    required this.nome,
    required this.ruolo,
    this.sistema = '',
    this.modello = '',
    this.utente = '',
    this.vistoIl,
    this.finoA,
    this.invito = '',
    this.questo = false,
  });

  factory UnaPersona.da(Map<dynamic, dynamic> detto) {
    final ospite = detto['ospite'];
    return UnaPersona(
      id: _testo(detto['id']),
      nome: _testo(detto['nome']),
      ruolo: Ruolo.da(detto['ruolo']),
      sistema: _testo(detto['sistema']),
      modello: _testo(detto['modello']),
      utente: _testo(detto['utente']),
      vistoIl: _quando(detto['vistoIl']),
      finoA: _quando(detto['finoA']),
      invito: ospite is Map ? _testo(ospite['invito']) : '',
      questo: detto['questo'] == true,
    );
  }

  final String id;
  final String nome;
  final Ruolo ruolo;
  final String sistema;
  final String modello;

  /// Il nome dell'utente di Home Assistant che sta dietro a questo telefono.
  final String utente;
  final DateTime? vistoIl;

  /// Fin quando entra: c'e' solo per gli ospiti (e per la casa di prova).
  final DateTime? finoA;

  /// L'invito da cui e' entrato, se e' un ospite.
  final String invito;

  /// Se e' il telefono che sta guardando: questo non si stacca da qui.
  final bool questo;
}

/// Un invito ancora valido.
class UnInvito {
  const UnInvito({
    required this.id,
    required this.nome,
    required this.scadeIl,
    this.permessi = const {},
    this.utente = '',
    this.telefoni = 0,
  });

  factory UnInvito.da(Map<dynamic, dynamic> detto) => UnInvito(
    id: _testo(detto['id']),
    nome: _testo(detto['nome']),
    scadeIl:
        _quando(detto['scadeIl']) ?? DateTime.fromMillisecondsSinceEpoch(0),
    permessi: _permessi(detto['permessi']),
    utente: _testo(detto['utente']),
    telefoni: detto['telefoni'] is num ? (detto['telefoni'] as num).toInt() : 0,
  );

  final String id;
  final String nome;
  final DateTime scadeIl;

  /// I permessi aperti: quelli che non ci sono restano chiusi.
  final Set<String> permessi;

  /// L'utente di Home Assistant che sta dietro all'invito.
  final String utente;

  /// Quanti telefoni sono gia' entrati con questo invito.
  final int telefoni;
}

/// Un utente di Home Assistant che puo' stare dietro a un ospite: attivo, e
/// che non amministra.
typedef UtenteDellOspite = ({String id, String nome});

/// Quello che il ponte dice di questa casa.
class LeCasaPersone {
  const LeCasaPersone({
    this.persone = const [],
    this.inviti = const [],
    this.utenti = const [],
    this.ore = const [4, 24, 72, 168],
    this.invitiAlMassimo = 5,
    this.telefoniPerInvito = 4,
    this.postiMassimi,
    this.postiLiberi,
  });

  factory LeCasaPersone.da(Object? detto) {
    if (detto is! Map) return const LeCasaPersone();
    final persone = [
      for (final una in _elenco(detto['persone']))
        if (una is Map) UnaPersona.da(una),
    ];
    final inviti = [
      for (final uno in _elenco(detto['inviti']))
        if (uno is Map) UnInvito.da(uno),
    ];
    final utenti = <UtenteDellOspite>[
      for (final uno in _elenco(detto['utenti']))
        if (uno is Map && _testo(uno['id']).isNotEmpty)
          (id: _testo(uno['id']), nome: _testo(uno['nome'])),
    ];
    final ore = [
      for (final una in _elenco(detto['ore']))
        if (una is num && una > 0) una.toInt(),
    ];
    final posti = detto['posti'];
    return LeCasaPersone(
      persone: persone,
      inviti: inviti,
      utenti: utenti,
      ore: ore.isEmpty ? const [4, 24, 72, 168] : ore,
      invitiAlMassimo: detto['invitiAlMassimo'] is num
          ? (detto['invitiAlMassimo'] as num).toInt()
          : 5,
      telefoniPerInvito: detto['telefoniPerInvito'] is num
          ? (detto['telefoniPerInvito'] as num).toInt()
          : 4,
      postiMassimi: posti is Map && posti['massimi'] is num
          ? (posti['massimi'] as num).toInt()
          : null,
      postiLiberi: posti is Map && posti['liberi'] is num
          ? (posti['liberi'] as num).toInt()
          : null,
    );
  }

  final List<UnaPersona> persone;
  final List<UnInvito> inviti;
  final List<UtenteDellOspite> utenti;

  /// Le durate che si propongono per un invito, in ore.
  final List<int> ore;
  final int invitiAlMassimo;
  final int telefoniPerInvito;

  /// Quanti telefoni possono stare in questa casa, ospiti compresi: `null`
  /// quando il limite non c'e' (Premium). Gli ospiti contano come gli altri:
  /// «discorso telefonico e ospite sempre in base alle regole premium».
  final int? postiMassimi;

  /// Quanti posti restano; `null` senza limite.
  final int? postiLiberi;

  /// Se un ospite in piu' non troverebbe posto.
  bool get senzaPosti => postiLiberi == 0;

  /// I telefoni di un ruolo, nell'ordine in cui il ponte li ha detti.
  List<UnaPersona> di(Ruolo ruolo) => [
    for (final una in persone)
      if (una.ruolo == ruolo) una,
  ];
}

/// Un invito appena fatto: il QR da far inquadrare all'ospite.
class InvitoFatto {
  const InvitoFatto({
    required this.invito,
    required this.testo,
    required this.qr,
  });

  final UnInvito invito;

  /// Quello che c'e' scritto nel QR (`gdahome|1|codice|…`).
  final String testo;

  /// Il QR gia' disegnato dal ponte, in PNG.
  final Uint8List qr;
}

/// Lo sportello del ponte per persone e permessi.
class LePersone {
  const LePersone(this._filo);

  final Filo _filo;

  Future<LeCasaPersone> elenco() async =>
      LeCasaPersone.da(await _filo.risultato({'type': 'ponte/persone/elenco'}));

  Future<InvitoFatto> invita({
    required String nome,
    required int ore,
    required String utente,
    Set<String> permessi = const {},
  }) async {
    final detto = await _filo.risultato({
      'type': 'ponte/persone/invita',
      'nome': nome,
      'ore': ore,
      'utente': utente,
      'permessi': {
        for (final uno in permessiDegliOspiti) uno: permessi.contains(uno),
      },
    });
    if (detto is! Map || detto['invito'] is! Map) {
      throw const FormatException('risposta del ponte senza invito');
    }
    final png = detto['png'];
    return InvitoFatto(
      invito: UnInvito.da(detto['invito'] as Map),
      testo: _testo(detto['testo']),
      qr: png is String ? base64Decode(png) : Uint8List(0),
    );
  }

  /// Toglie un invito: chi e' entrato con lui esce subito.
  Future<void> togliInvito(String invito) =>
      _filo.risultato({'type': 'ponte/persone/togli-invito', 'invito': invito});

  /// Stacca un telefono da questa casa: per rientrare dovra' abbinarsi di
  /// nuovo.
  Future<void> stacca(String dispositivo) => _filo.risultato({
    'type': 'ponte/persone/stacca',
    'dispositivo': dispositivo,
  });
}

String _testo(Object? detto) => detto is String ? detto.trim() : '';

List<Object?> _elenco(Object? detto) =>
    detto is List ? detto.cast<Object?>() : const [];

DateTime? _quando(Object? detto) => detto is num && detto > 0
    ? DateTime.fromMillisecondsSinceEpoch(detto.toInt())
    : null;

/// I permessi aperti di un invito. Il ponte li manda come
/// `{antifurto: true, …}`; un elenco di nomi va bene lo stesso.
Set<String> _permessi(Object? detto) {
  if (detto is Map) {
    return {
      for (final uno in permessiDegliOspiti)
        if (detto[uno] == true) uno,
    };
  }
  if (detto is List) {
    return {
      for (final uno in detto)
        if (uno is String && permessiDegliOspiti.contains(uno)) uno,
    };
  }
  return const {};
}
