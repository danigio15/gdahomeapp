/// La fotografia per l'auto, sul telefono: un file nella cartella privata.
///
/// `getApplicationSupportDirectory()` su Android e' `context.getFilesDir()` —
/// e' il codice del plugin, non una somiglianza di nomi — che e' esattamente
/// dove il Kotlin dell'auto va a leggere (`auto/LaFotoDellaCasa.kt`). I due
/// capi devono restare lo stesso file, e il nome sta scritto una volta in
/// `la_foto.dart`.
///
/// Sull'iPhone la legge CarPlay (`ios/Runner/LaCasaInCarPlay.swift`): la
/// domotica da sola in CarPlay non ci entra — le categorie sono chiuse — ma
/// gdahome ci entra come navigatore, e la casa sta dietro il tasto con la
/// casetta, come su Android Auto. `getApplicationSupportDirectory()`
/// sull'iPhone e' `Library/Application Support`, e Swift guarda li'.
library;

import 'dart:async' show unawaited;
import 'dart:io';

import 'package:flutter/services.dart' show MethodChannel;
import 'package:path_provider/path_provider.dart';

import 'i_comandi.dart';
import 'la_foto.dart';
import 'la_licenza.dart';

/// Scrive la fotografia, se c'e' da scriverla. Torna `true` se l'ha scritta.
///
/// Prima in un file accanto e poi si rinomina: l'auto legge quando le pare —
/// e' un altro processo — e senza questo passaggio un giorno le capiterebbe di
/// leggerne meta'. Il rinomina, sullo stesso disco, e' una cosa sola.
Future<bool> lasciaLaFotoAllAuto(
  String detto, {
  required String casa,
  bool daSola = true,
}) {
  final scritta = laFotoDaScrivere(detto, casa: casa, daSola: daSola);
  if (scritta == null) return Future.value(false);
  return _unaAllaVolta(() => _lasciaLaFoto(detto, scritta, daSola: daSola));
}

/* Una scrittura alla volta, nell'ordine in cui arrivano.
 *
 * La fotografia e le sue ricette passano tutte dallo stesso file di passaggio
 * (`.mezzo`), e chi le scrive non aspetta chi c'era prima: la plancia ne manda
 * due di fila quando la pagina si apre e la configurazione arriva un attimo
 * dopo, e chi esegue un comando corregge la stessa fotografia. Due scritture
 * insieme sullo stesso file ne facevano uno solo coi pezzi di tutt'e due — un
 * JSON che non si legge, e in macchina e al polso «non e' arrivato niente» —
 * oppure lasciavano la fotografia di una e le ricette dell'altra: il tasto al
 * polso c'era, e toccandolo «Questo si fa dal telefono». E' lo stesso guaio
 * che aveva avuto il biglietto di Premium (`_conIlBigliettoPerLAuto` in
 * `main.dart`), e si cura allo stesso modo. */
Future<void> _fila = Future<void>.value();

Future<T> _unaAllaVolta<T>(Future<T> Function() lavoro) {
  final fatto = _fila.then((_) => lavoro());
  _fila = fatto.then((_) {}, onError: (Object _) {});
  return fatto;
}

Future<bool> _lasciaLaFoto(
  String detto,
  String scritta, {
  required bool daSola,
}) async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final mezzo = File('${cartella.path}/$nomeDelFile.mezzo');
    await mezzo.writeAsString(scritta, flush: true);
    await mezzo.rename('${cartella.path}/$nomeDelFile');
    /* Le ricette vanno in un file loro, e non in quello dell'auto: la' dentro
     * ci vanno i nomi, e nomi e basta. Col lucchetto acceso non se ne scrive
     * nessuna — niente parte da solo, e una ricetta che nessuno eseguira' e'
     * solo un elenco di entita' in piu' sul disco. */
    final ricette = leRicetteDaScrivere(detto);
    await _leRicette(cartella, nomeDelleRicette, daSola ? ricette : const []);
    /* Per l'orologio ci sono sempre: col lucchetto l'auto non comanda, il
     * polso si' (vedi `subitoAlPolso` in `la_foto.dart`). */
    await _leRicette(cartella, nomeDelleRicetteDelPolso, ricette);
    _diciloAllOrologio();
    return true;
  } catch (_) {
    /* Il disco pieno, un permesso, la cartella che non c'e': in macchina si
     * vedra' quella di prima, o la schermata che dice che non e' arrivata
     * niente. Non e' un motivo per disturbare chi sta usando l'app. */
    return false;
  }
}

/// Dopo un comando partito da solo (dall'orologio, dall'auto): il
/// dispositivo [entita] nella fotografia com'e' adesso, e l'orologio
/// avvisato. Vedi [laFotoColDispositivo]. Non solleva mai.
Future<void> aggiornaIlDispositivoNellaFoto(
  String entita, {
  required bool acceso,
}) => aggiornaIDispositiviNellaFoto({entita: acceso});

/// Lo stesso, per tanti dispositivi in una volta: una riscrittura sola, e
/// l'orologio avvisato una volta. Non solleva mai.
Future<void> aggiornaIDispositiviNellaFoto(Map<String, bool> accesi) =>
    accesi.isEmpty
    ? Future<void>.value()
    : _unaAllaVolta(() => _aggiornaIDispositivi(accesi));

Future<void> _aggiornaIDispositivi(Map<String, bool> accesi) async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final foto = File('${cartella.path}/$nomeDelFile');
    if (!await foto.exists()) return;
    final nuova = laFotoCoiDispositivi(await foto.readAsString(), accesi);
    if (nuova == null) return;
    final mezzo = File('${cartella.path}/$nomeDelFile.mezzo');
    await mezzo.writeAsString(nuova, flush: true);
    await mezzo.rename(foto.path);
    _diciloAllOrologio();
  } catch (_) {
    /* Al giro dopo la plancia la riscrive comunque giusta. */
  }
}

/// Le entita' dei dispositivi che stanno nella fotografia: quelle di cui al
/// polso si vede una riga. Vuoto se la fotografia non c'e'.
Future<List<String>> iDispositiviDellaFoto() async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final foto = File('${cartella.path}/$nomeDelFile');
    if (!await foto.exists()) return const [];
    return iDispositiviNella(await foto.readAsString());
  } catch (_) {
    return const [];
  }
}

/// Il comando che l'auto ha lasciato, se ce n'e' uno da eseguire adesso.
///
/// Si toglie il file PRIMA di tornare, e si torna quello che c'era dentro: se
/// l'app muore mentre lo esegue, al riavvio non lo trova piu' e non lo rifa'.
/// Un cancello aperto due volte e' meglio di un cancello aperto ogni volta che
/// l'app si riapre — e con questo ordine non succede ne' l'uno ne' l'altro.
///
/// Anche un comando scaduto si toglie: resterebbe li' a farsi ritrovare a ogni
/// apertura, e ogni volta verrebbe buttato via di nuovo.
Future<String?> prendiIlComandoDellAuto() async =>
    (await prendiIlComandoLasciato())?.id;

/// Il comando lasciato, e se l'ha lasciato l'orologio: dal polso si comanda
/// anche col lucchetto acceso, dall'auto no ([leRicetteDelPolso]).
Future<({String id, bool dalPolso})?> prendiIlComandoLasciato() async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final file = File('${cartella.path}/$nomeDelComando');
    if (!await file.exists()) return null;
    final detto = await file.readAsString();
    await file.delete();
    final id = ilComandoDellAuto(
      detto,
      adesso: DateTime.now().millisecondsSinceEpoch,
    );
    if (id == null) return null;
    return (id: id, dalPolso: ilComandoVieneDalPolso(detto));
  } catch (_) {
    /* Non c'era, non si e' letto, non si e' tolto: non si preme niente. In
     * macchina si e' gia' visto che il comando parte quando l'app e' in linea,
     * e questa volta non lo era. */
    return null;
  }
}

Future<void> _leRicette(
  Directory cartella,
  String nome,
  List<RicettaDellAzione> ricette,
) async {
  final file = File('${cartella.path}/$nome');
  try {
    if (ricette.isEmpty) {
      if (await file.exists()) await file.delete();
      return;
    }
    final mezzo = File('${file.path}.mezzo');
    await mezzo.writeAsString(leRicetteScritte(ricette), flush: true);
    await mezzo.rename(file.path);
  } catch (_) {
    /* Senza ricette i tasti aspettano l'app, che e' quello che facevano
     * prima: non e' un motivo per non scrivere la fotografia. */
  }
}

/// Le ricette scritte, per chi deve eseguire un comando: quelle della
/// plancia, quelle dei comandi rapidi scelti per il navigatore e quelle dei
/// tasti del widget: un tasto premuto sulla schermata Home arriva da qui, per
/// la stessa strada di quello premuto in macchina.
Future<List<RicettaDellAzione>> leRicetteDellAuto() async {
  final dellaPlancia = await _quelleDellaPlancia(nomeDelleRicette);
  return [
    ...?dellaPlancia,
    ...(await leggiIComandi()).ricette,
    ...(await leggiIlWidget()).ricette,
  ];
}

/// Le ricette per un comando che arriva dall'orologio: ci sono anche col
/// lucchetto acceso.
///
/// Il file del polso c'e' da quando l'app lo scrive, cioe' dalla prima
/// fotografia che la plancia manda **dopo** l'aggiornamento — e la plancia la
/// manda solo quando e' sotto gli occhi di qualcuno. Chi aggiorna e prova
/// subito dall'orologio quel file non ce l'ha ancora: valgono le ricette che
/// c'erano gia', quelle dell'auto, che e' quello con cui il polso comandava
/// prima. Senza, per ogni luce usciva «Questo si fa dal telefono: apri
/// GdAHome» anche a chi il lucchetto non l'ha mai messo.
Future<List<RicettaDellAzione>> leRicetteDelPolso() async {
  final dellaPlancia =
      await _quelleDellaPlancia(nomeDelleRicetteDelPolso) ??
      await _quelleDellaPlancia(nomeDelleRicette);
  return [
    ...?dellaPlancia,
    ...(await leggiIComandi()).ricette,
    ...(await leggiIlWidget()).ricette,
  ];
}

/// Le ricette scritte in [nome], o `null` se quel file non c'e'.
Future<List<RicettaDellAzione>?> _quelleDellaPlancia(String nome) async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final file = File('${cartella.path}/$nome');
    if (!await file.exists()) return null;
    return leRicetteDaScrivere(await file.readAsString());
  } catch (_) {
    return null;
  }
}

/// I comandi rapidi scelti per l'auto; `null` se non si e' mai scelto
/// niente (e allora si propongono i primi, vedi `iPrimiComandi`).
Future<IComandiScelti?> leggiIComandiSeCi() => _sceltiSeCi(nomeDeiComandi);

Future<IComandiScelti> leggiIComandi() async =>
    await leggiIComandiSeCi() ?? const IComandiScelti();

/// Scrive i comandi scelti, dove li trova anche il servizio dell'auto. Come
/// la fotografia: prima un file a parte, poi al suo posto, perche' l'auto
/// non legga mai un file a meta'.
Future<bool> scriviIComandi(IComandiScelti scelti) =>
    _scriviIScelti(nomeDeiComandi, scelti.comeSiScrive);

/// I tasti scelti per il widget «La casa»; `null` se non si e' mai scelto
/// niente (e allora il widget mostra dispositivi e azioni della plancia).
Future<IComandiScelti?> leggiIlWidgetSeCi() => _sceltiSeCi(nomeDelWidget);

Future<IComandiScelti> leggiIlWidget() async =>
    await leggiIlWidgetSeCi() ?? const IComandiScelti();

/// Scrive i tasti del widget e lo fa ridisegnare: lo stesso colpetto che
/// porta la fotografia all'orologio ridisegna anche il widget, su Android e
/// su iPhone. Senza arrivo: il widget non guida.
Future<bool> scriviIlWidget(IComandiScelti scelti) => _scriviIScelti(
  nomeDelWidget,
  IComandiScelti(comandi: scelti.comandi.take(tastiNelWidget).toList())
      .comeSiScrive,
);

Future<IComandiScelti?> _sceltiSeCi(String nome) async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final file = File('${cartella.path}/$nome');
    if (!await file.exists()) return null;
    return IComandiScelti.leggi(await file.readAsString());
  } catch (_) {
    return null;
  }
}

Future<bool> _scriviIScelti(String nome, String detto) async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final mezzo = File('${cartella.path}/$nome.mezzo');
    await mezzo.writeAsString(detto, flush: true);
    await mezzo.rename('${cartella.path}/$nome');
    _diciloAllOrologio();
    return true;
  } catch (_) {
    return false;
  }
}

/// Dice all'auto se la casa e' Premium, e fino a quando (`la_licenza.dart`).
///
/// Come la fotografia: prima un file a parte e poi al suo posto, perche'
/// l'auto non legga mai un biglietto a meta' — che varrebbe «no» proprio a chi
/// ha pagato. Se non si riesce a scrivere resta quello di prima, che scade da
/// solo.
Future<bool> diciLaLicenzaAllAuto({
  required bool premium,
  DateTime? fino,
}) async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final mezzo = File('${cartella.path}/$nomeDellaLicenza.mezzo');
    await mezzo.writeAsString(
      laLicenzaScritta(premium: premium, fino: fino),
      flush: true,
    );
    await mezzo.rename('${cartella.path}/$nomeDellaLicenza');
    _diciloAllOrologio();
    return true;
  } catch (_) {
    return false;
  }
}

/// Se il biglietto lasciato all'auto dice Premium adesso: lo legge il motore
/// senza schermo prima di eseguire un comando premuto in macchina.
Future<bool> laLicenzaDellAuto() async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final file = File('${cartella.path}/$nomeDellaLicenza');
    if (!await file.exists()) return false;
    return laLicenzaVale(
      await file.readAsString(),
      adesso: DateTime.now().millisecondsSinceEpoch,
    );
  } catch (_) {
    return false;
  }
}

/// Le azioni rapide della plancia che partono da sole, dall'ultima
/// fotografia lasciata all'auto.
Future<List<ComandoRapido>> leAzioniRapide() async {
  try {
    final cartella = await getApplicationSupportDirectory();
    final foto = File('${cartella.path}/$nomeDelFile');
    if (!await foto.exists()) return const [];
    return leAzioniDellaPlancia(
      await foto.readAsString(),
      await _quelleDellaPlancia(nomeDelleRicette) ?? const [],
    );
  } catch (_) {
    return const [];
  }
}

/// Dove si dice all'orologio che i file dell'auto sono cambiati.
///
/// L'orologio — Apple Watch e Wear OS — legge gli stessi tre file dell'auto
/// (la fotografia, i comandi scelti, il biglietto di Premium), ma non dal
/// disco: glieli porta il telefono, che li rilegge quando qui gli si dice che
/// sono cambiati (`ios/Runner/LOrologio.swift`,
/// `android/.../orologio/IlTramiteDellOrologio.kt`). Lo stesso nome nei tre
/// posti; vedi `docs/OROLOGIO.md`.
const String canaleDellOrologio = 'gdahome/orologio';

/// Un colpetto e basta: non si aspetta e non solleva. Senza orologio — o
/// nelle prove, dove il canale non c'e' — non succede niente.
void _diciloAllOrologio() {
  try {
    unawaited(
      const MethodChannel(canaleDellOrologio)
          .invokeMethod<void>('aggiorna')
          .catchError((Object _) {}),
    );
  } catch (_) {}
}
