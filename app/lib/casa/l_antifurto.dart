/// L'antifurto, come lo vede l'app: le centrali della casa
/// (`alarm_control_panel`), com'e' messa ognuna, e i tasti che ha.
///
/// La pagina «Antifurto» (`schermate/l_antifurto.dart`) ci arriva da dentro
/// l'app, dalla piastrella delle impostazioni rapide di Android, dalla
/// scorciatoia sull'icona e, sull'iPhone, dal comando «Antifurto» (Siri, il
/// Centro di Controllo, il tasto Azione): tutte aprono `gdahome://antifurto`.
///
/// Qui niente disegno: le regole, che si provano scrivendo un'entita'.
library;

import '../parole.dart';
import 'entita.dart';

/// I modi che una centrale sa fare: i bit di `supported_features` di Home
/// Assistant (`AlarmControlPanelEntityFeature`).
enum ModoDellAntifurto {
  casa(1, 'alarm_arm_home', 'armed_home'),
  totale(2, 'alarm_arm_away', 'armed_away'),
  notte(4, 'alarm_arm_night', 'armed_night'),
  personalizzato(16, 'alarm_arm_custom_bypass', 'armed_custom_bypass'),
  vacanza(32, 'alarm_arm_vacation', 'armed_vacation');

  const ModoDellAntifurto(this.bit, this.servizio, this.stato);

  final int bit;
  final String servizio;
  final String stato;

  String get nome => switch (this) {
    ModoDellAntifurto.casa => inLingua(it: 'Casa', en: 'Home'),
    ModoDellAntifurto.totale => inLingua(it: 'Totale', en: 'Away'),
    ModoDellAntifurto.notte => inLingua(it: 'Notte', en: 'Night'),
    ModoDellAntifurto.personalizzato => inLingua(
      it: 'Personalizzato',
      en: 'Custom',
    ),
    ModoDellAntifurto.vacanza => inLingua(it: 'Vacanza', en: 'Vacation'),
  };
}

/// Come sta una centrale, per il colore e il disegno.
enum ComeStaLAntifurto { spento, inserito, inPassaggio, scattato, muto }

/// Una centrale dell'antifurto, letta da un'entita'.
class CentraleDellAntifurto {
  const CentraleDellAntifurto({
    required this.id,
    required this.nome,
    required this.stato,
    required this.modi,
    this.codice = false,
    this.codicePerInserire = false,
    this.dal,
  });

  /// `null` se l'entita' non e' una centrale.
  static CentraleDellAntifurto? da(Entita entita) {
    if (entita.dominio != 'alarm_control_panel') return null;
    final bit = (entita.attributi['supported_features'] as num?)?.toInt();
    /* Senza `supported_features` (una centrale scritta a mano, un modello
     * vecchio) si offrono i due di sempre: totale e casa. */
    final modi = bit == null
        ? const [ModoDellAntifurto.totale, ModoDellAntifurto.casa]
        : [
            for (final modo in _ordine)
              if (bit & modo.bit != 0) modo,
          ];
    final formato = entita.attributi['code_format'];
    final codice = formato is String && formato.isNotEmpty;
    return CentraleDellAntifurto(
      id: entita.id,
      nome: entita.nome,
      stato: entita.stato,
      modi: modi,
      codice: codice,
      /* `code_arm_required` falso: il codice serve solo per disinserire. */
      codicePerInserire:
          codice && entita.attributi['code_arm_required'] != false,
      dal: entita.cambiataIl,
    );
  }

  /// Nell'ordine in cui si usano: chi esce, chi va a dormire, chi resta.
  static const _ordine = [
    ModoDellAntifurto.totale,
    ModoDellAntifurto.notte,
    ModoDellAntifurto.casa,
    ModoDellAntifurto.vacanza,
    ModoDellAntifurto.personalizzato,
  ];

  final String id;
  final String nome;
  final String stato;
  final List<ModoDellAntifurto> modi;

  /// Se la centrale vuole un codice (`code_format`).
  final bool codice;

  /// Se lo vuole anche per inserire, non solo per disinserire.
  final bool codicePerInserire;

  /// Da quando e' cosi'.
  final DateTime? dal;

  ComeStaLAntifurto get come => switch (stato) {
    'disarmed' => ComeStaLAntifurto.spento,
    'triggered' => ComeStaLAntifurto.scattato,
    'arming' || 'pending' || 'disarming' => ComeStaLAntifurto.inPassaggio,
    'unavailable' || 'unknown' || '' => ComeStaLAntifurto.muto,
    _ => ComeStaLAntifurto.inserito,
  };

  /// Com'e', in parole: «Inserito notte», «Sta contando per disinserire».
  String get statoInParole => switch (stato) {
    'disarmed' => inLingua(it: 'Disinserito', en: 'Disarmed'),
    'armed_away' => inLingua(it: 'Inserito totale', en: 'Armed away'),
    'armed_home' => inLingua(it: 'Inserito casa', en: 'Armed home'),
    'armed_night' => inLingua(it: 'Inserito notte', en: 'Armed night'),
    'armed_vacation' => inLingua(it: 'Inserito vacanza', en: 'Armed vacation'),
    'armed_custom_bypass' => inLingua(
      it: 'Inserito personalizzato',
      en: 'Armed custom',
    ),
    'arming' => inLingua(it: 'Si sta inserendo', en: 'Arming'),
    'pending' => inLingua(
      it: 'Sta contando per disinserire',
      en: 'Counting down to disarm',
    ),
    'disarming' => inLingua(it: 'Si sta disinserendo', en: 'Disarming'),
    'triggered' => inLingua(it: 'Scattato', en: 'Triggered'),
    _ => inLingua(it: 'Non risponde', en: 'Not responding'),
  };

  /// I tasti di adesso: da spento i modi che sa fare; da inserito, che stia
  /// contando o che sia scattato, «Disinserisci». Una centrale che non
  /// risponde non ne ha.
  List<TastoDellAntifurto> get tasti => switch (come) {
    ComeStaLAntifurto.muto => const [],
    ComeStaLAntifurto.spento => [
      for (final modo in modi)
        TastoDellAntifurto(
          servizio: modo.servizio,
          etichetta: modo.nome,
          modo: modo,
          codice: codicePerInserire,
        ),
    ],
    _ => [
      TastoDellAntifurto(
        servizio: 'alarm_disarm',
        etichetta: inLingua(it: 'Disinserisci', en: 'Disarm'),
        codice: codice,
      ),
    ],
  };
}

/// Un tasto della pagina: il servizio da chiamare, e se vuole il codice.
class TastoDellAntifurto {
  const TastoDellAntifurto({
    required this.servizio,
    required this.etichetta,
    this.modo,
    this.codice = false,
  });

  final String servizio;
  final String etichetta;

  /// Il modo che inserisce; `null` per «Disinserisci».
  final ModoDellAntifurto? modo;
  final bool codice;

  bool get disinserisce => servizio == 'alarm_disarm';

  /// Quello che il sistema scrive sopra il volto o l'impronta.
  String get perche => disinserisce
      ? inLingua(it: 'Per disinserire l\'antifurto', en: 'To disarm the alarm')
      : inLingua(it: 'Per inserire l\'antifurto', en: 'To arm the alarm');

  /// Quello che va a Home Assistant insieme al servizio.
  Map<String, dynamic>? dati(String? codice) =>
      codice == null || codice.isEmpty ? null : {'code': codice};
}

/// Le centrali della casa, prima quelle che chiedono attenzione: scattata,
/// poi in passaggio, poi inserita, poi spenta; a parita', per nome.
List<CentraleDellAntifurto> centraliDellaCasa(Iterable<Entita> entita) {
  final tutte = [
    for (final una in entita)
      if (CentraleDellAntifurto.da(una) case final centrale?) centrale,
  ];
  int peso(CentraleDellAntifurto c) => switch (c.come) {
    ComeStaLAntifurto.scattato => 0,
    ComeStaLAntifurto.inPassaggio => 1,
    ComeStaLAntifurto.inserito => 2,
    ComeStaLAntifurto.spento => 3,
    ComeStaLAntifurto.muto => 4,
  };
  tutte.sort((a, b) {
    final prima = peso(a).compareTo(peso(b));
    return prima != 0 ? prima : a.nome.compareTo(b.nome);
  });
  return tutte;
}

/// «La casa, da sola» (`ponte/src/i-modi-della-casa.js`): l'ultima volta
/// che, inserendo o disinserendo, la casa ha fatto qualcosa da se'.
class LUltimaVoltaDellaCasa {
  const LUltimaVoltaDellaCasa({
    required this.modo,
    required this.alle,
    this.fatto = const {},
    this.errori = 0,
    this.da = '',
  });

  /// Dalla risposta di `ponte/modi-della-casa/stato`; `null` se non c'e'.
  static LUltimaVoltaDellaCasa? leggi(Object? detto) {
    if (detto is! Map) return null;
    final ultimo = detto['ultimo'];
    if (ultimo is! Map) return null;
    final modo = ultimo['modo'];
    final alle = ultimo['alle'];
    if (modo is! String || alle is! num) return null;
    final fatto = ultimo['fatto'];
    return LUltimaVoltaDellaCasa(
      modo: modo,
      alle: DateTime.fromMillisecondsSinceEpoch(alle.toInt()),
      fatto: {
        if (fatto is Map)
          for (final MapEntry(:key, :value) in fatto.entries)
            if (key is String && value is num) key: value.toInt(),
      },
      errori: (ultimo['errori'] as num?)?.toInt() ?? 0,
      da: ultimo['da'] is String ? ultimo['da'] as String : '',
    );
  }

  final String modo;
  final DateTime alle;
  final Map<String, int> fatto;
  final int errori;

  /// Chi l'ha fatto fare: `navigatore` per l'arrivo col navigatore
  /// (`l_arrivo.dart`), vuoto per l'antifurto.
  final String da;

  String get nomeDelModo => switch (modo) {
    _ when da == 'navigatore' => inLingua(
      it: 'Rientro col navigatore',
      en: 'Coming home by navigator',
    ),
    'casa' => inLingua(it: 'Casa', en: 'Home'),
    'notte' => inLingua(it: 'Notte', en: 'Night'),
    'fuori' => inLingua(it: 'Fuori', en: 'Away'),
    _ => inLingua(it: 'Rientro', en: 'Coming home'),
  };

  /// «3 luci, 2 tapparelle»: come la plancia (`elencoDelFatto`).
  String get elenco {
    String n(int quante, String unoIt, String unoEn, String tIt, String tEn) =>
        quante == 1
        ? inLingua(it: unoIt, en: unoEn)
        : inLingua(it: '$quante $tIt', en: '$quante $tEn');
    return [
      if ((fatto['scene'] ?? 0) > 0)
        n(fatto['scene']!, '1 scena', '1 scene', 'scene', 'scenes'),
      if ((fatto['luci'] ?? 0) > 0)
        n(fatto['luci']!, '1 luce', '1 light', 'luci', 'lights'),
      if ((fatto['tapparelle'] ?? 0) > 0)
        n(
          fatto['tapparelle']!,
          '1 tapparella',
          '1 shutter',
          'tapparelle',
          'shutters',
        ),
      if ((fatto['clima'] ?? 0) > 0)
        n(
          fatto['clima']!,
          '1 clima',
          '1 climate unit',
          'clima',
          'climate units',
        ),
    ].join(', ');
  }

  /// «Notte alle 23:12 · 3 luci, 2 tapparelle».
  String inParole(DateTime adesso) {
    final ora =
        '${alle.hour.toString().padLeft(2, '0')}:'
        '${alle.minute.toString().padLeft(2, '0')}';
    final oggi =
        alle.year == adesso.year &&
        alle.month == adesso.month &&
        alle.day == adesso.day;
    final quando = oggi
        ? inLingua(it: 'alle $ora', en: 'at $ora')
        : inLingua(
            it: 'il ${alle.day}/${alle.month} alle $ora',
            en: 'on ${alle.month}/${alle.day} at $ora',
          );
    final cosa = elenco.isEmpty ? '' : ' · $elenco';
    final male = errori > 0
        ? ' · ${inLingua(it: '$errori non riuscite', en: '$errori failed')}'
        : '';
    return '$nomeDelModo $quando$cosa$male';
  }
}
