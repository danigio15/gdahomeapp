/// La fotografia per l'auto, nel browser: non si lascia da nessuna parte.
///
/// Android Auto e' un telefono attaccato a una macchina. Nel browser non c'e',
/// e un file nemmeno. La funzione c'e' lo stesso perche' la firma e' una sola
/// — chi apre la plancia non sa su che sistema gira — e qui dice «no».
library;

import 'i_comandi.dart';
import 'la_foto.dart';

/// Sempre `false`: non c'era niente dove scriverla.
Future<bool> lasciaLaFotoAllAuto(
  String detto, {
  required String casa,
  bool daSola = true,
}) async => false;

/// Sempre `null`: nessuna auto ha lasciato niente da premere.
Future<String?> prendiIlComandoDellAuto() async => null;

/// Sempre `null`: nel browser non c'e' ne' auto ne' orologio.
Future<({String id, bool dalPolso})?> prendiIlComandoLasciato() async => null;

/// Nessuna ricetta: nel browser non c'e' niente che parta da solo.
Future<List<RicettaDellAzione>> leRicetteDellAuto() async => const [];

Future<List<RicettaDellAzione>> leRicetteDelPolso() async => const [];

/// Nel browser non c'e' nessuna auto: nessun comando da scegliere.
Future<IComandiScelti?> leggiIComandiSeCi() async => null;

Future<IComandiScelti> leggiIComandi() async => const IComandiScelti();

Future<bool> scriviIComandi(IComandiScelti scelti) async => false;

/// Nel browser non c'e' una schermata Home con un widget.
Future<IComandiScelti?> leggiIlWidgetSeCi() async => null;

Future<IComandiScelti> leggiIlWidget() async => const IComandiScelti();

Future<bool> scriviIlWidget(IComandiScelti scelti) async => false;

Future<List<ComandoRapido>> leAzioniRapide() async => const [];

/// Nel browser non c'e' nessuna auto a cui dirlo.
Future<bool> diciLaLicenzaAllAuto({
  required bool premium,
  DateTime? fino,
}) async => false;

/// Nel browser nessuna auto: niente Premium in auto da guardare.
Future<bool> laLicenzaDellAuto() async => false;

/// Nel browser non c'e' fotografia da correggere.
Future<void> aggiornaIlDispositivoNellaFoto(
  String entita, {
  required bool acceso,
}) async {}

Future<void> aggiornaIDispositiviNellaFoto(Map<String, bool> accesi) async {}

/// Nel browser non c'e' fotografia, e quindi nessun dispositivo dentro.
Future<List<String>> iDispositiviDellaFoto() async => const [];
