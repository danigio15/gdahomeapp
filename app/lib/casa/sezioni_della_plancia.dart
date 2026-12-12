/// Le sezioni spente della plancia di chi guarda.
///
/// «Se l'utente non vede la plancia dove c'e' l'auto non deve poter vedere le
/// cose.» Dentro una plancia le sezioni si accendono e si spengono
/// (`cd_sections`, dove «non scritto» vuol dire acceso), e l'app deve dire la
/// stessa cosa che dice la plancia: niente Salute nel menu se la Salute e'
/// spenta, niente auto sulla tessera di GdANav se la sezione Auto e' spenta.
///
/// E' la stessa regola di `sezioniSpente` nel ponte
/// (`ponte/src/sezioni-della-plancia.js`): `cd_sections`, oppure la vecchia
/// `dm_dashboard_state.visibility`; testo JSON o oggetto, vale uguale.
library;

import 'dart:convert';

/// La chiave della sezione Auto.
const sezioneDellAuto = 'ev';

/// La chiave della sezione Salute.
const sezioneDellaSalute = 'salute';

/// La chiave della sezione Automazioni.
const sezioneDelleAutomazioni = 'automazioni';

Map<String, dynamic>? _comeOggetto(Object? valore) {
  if (valore is Map) return Map<String, dynamic>.from(valore);
  if (valore is! String || valore.trim().isEmpty) return null;
  try {
    final letto = jsonDecode(valore);
    return letto is Map ? Map<String, dynamic>.from(letto) : null;
  } catch (_) {
    return null;
  }
}

/// Le sezioni spente, dai valori della configurazione di una plancia.
Set<String> sezioniSpenteDai(Map<String, dynamic> valori) {
  final scritte =
      _comeOggetto(valori['cd_sections']) ??
      _comeOggetto(_comeOggetto(valori['dm_dashboard_state'])?['visibility']);
  if (scritte == null) return const {};
  return {
    for (final una in scritte.entries)
      if (una.value == false) una.key,
  };
}

/// Le sezioni spente come le dice il ponte (`sezioniSpente` nel quadro): un
/// elenco di nomi. Quello che non e' un nome non conta.
Set<String> sezioniSpenteDetteDalPonte(Object? dette) => {
  if (dette is List)
    for (final una in dette)
      if (una is String && una.isNotEmpty) una,
};
