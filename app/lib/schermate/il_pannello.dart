/// Le impostazioni del pannello a muro: Wi-Fi, Schermo, Suono, Zigbee,
/// Impostazioni pannello e Informazioni, le voci del gruppo «Pannello» del
/// menu (`menu.dart`).
///
/// «Dobbiamo rivedere completamente il menu laterale: anche per poter
/// impostare il Wi-Fi come lo facciamo?» Sul pannello il menu del telefono non
/// serviva a niente, e quello che serve a un tablet a muro non c'era.
///
/// Da dove vengono le cose:
///  - Wi-Fi, schermo, suono, modello: da Android, sul canale `gdahome/pannello`
///    (`android/app/src/muro/.../rete/IlPannello.kt`). «Cambia rete» apre la
///    scelta delle reti di Android, che sul pannello resta apposta.
///  - Impostazioni pannello: l'ora e il fuso del pannello, e le pagine delle
///    Impostazioni di Android, aperte da qui (`IlPannello.PAGINE`).
///  - Zigbee e riavvio: dalla casa (`ponte/pannello`), perche' li fa l'add-on,
///    che il pannello lo tiene con l'ADB: GdAHome OS espone il chip Zigbee in
///    rete, e riavviare vuole i permessi di sistema.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../casa/collegamento.dart';
import '../parole.dart';
import '../vestito/pezzi.dart';
import 'menu.dart';

const _canale = MethodChannel('gdahome/pannello');

/// Cosa dice Android del pannello (`IlPannello.stato`). Tutto puo' mancare:
/// un pannello che non lo sa dire non e' un errore.
class StatoDelPannello {
  const StatoDelPannello(this.detto);

  final Map<String, Object?> detto;

  String? get rete => detto['ssid'] as String?;
  bool get collegato => detto['collegato'] == true;
  int? get segnale => (detto['segnale'] as num?)?.toInt();
  int? get velocita => (detto['velocita'] as num?)?.toInt();
  String? get ip => detto['ip'] as String?;
  int get luminosita => ((detto['luminosita'] as num?) ?? 128).toInt();
  bool get automatica => detto['automatica'] == true;
  bool get puoScrivere => detto['puoScrivere'] == true;
  int get volume => ((detto['volume'] as num?) ?? 0).toInt();
  int get volumeMassimo => ((detto['volumeMassimo'] as num?) ?? 15).toInt();
  String get modello =>
      [detto['produttore'], detto['modello']].whereType<String>().join(' ');
  String? get android => detto['android'] as String?;

  /// L'ora del pannello, come la sa Android, nel suo fuso.
  DateTime? get ora {
    final ms = (detto['ora'] as num?)?.toInt();
    if (ms == null) return null;
    final scarto = (detto['scarto'] as num?)?.toInt() ?? 0;
    return DateTime.fromMillisecondsSinceEpoch(ms + scarto, isUtc: true);
  }

  /// Il fuso del pannello («Europe/Rome»), e lo scarto da Greenwich.
  String? get fuso => detto['fuso'] as String?;
  Duration get scarto =>
      Duration(milliseconds: ((detto['scarto'] as num?) ?? 0).toInt());

  /// «Data e ora automatiche» di Android: `null` se il pannello non lo dice.
  bool? get oraAutomatica => detto['oraAutomatica'] as bool?;

  /// Le pagine delle Impostazioni di Android che questo pannello ha
  /// (`IlPannello.PAGINE`); `null` se non lo dice (un'app di prima): allora
  /// si provano tutte.
  Set<String>? get pagine =>
      (detto['pagine'] as List?)?.whereType<String>().toSet();

  /// Il segnale detto a parole, come lo direbbe una persona.
  String get comeVaIlSegnale {
    final s = segnale;
    if (s == null) return '';
    if (s >= -55) return inLingua(it: 'ottimo', en: 'excellent');
    if (s >= -67) return inLingua(it: 'buono', en: 'good');
    if (s >= -75) return inLingua(it: 'debole', en: 'weak');
    return inLingua(it: 'molto debole', en: 'very weak');
  }
}

class SchermataDelPannello extends StatefulWidget {
  const SchermataDelPannello({
    super.key,
    required this.collegamento,
    required this.parte,
    required this.visibile,
  });

  final Collegamento collegamento;

  /// Quale voce del menu: Wi-Fi, Schermo, Suono, Zigbee, Impostazioni
  /// pannello o Informazioni.
  final Sezione parte;

  final bool visibile;

  @override
  State<SchermataDelPannello> createState() => _StatoDellaSchermata();
}

class _StatoDellaSchermata extends State<SchermataDelPannello> {
  StatoDelPannello? _stato;
  Map<String, Object?>? _zigbee;
  String _guaio = '';
  bool _lavora = false;
  Timer? _giro;

  @override
  void initState() {
    super.initState();
    if (widget.visibile) _guarda();
  }

  @override
  void didUpdateWidget(SchermataDelPannello prima) {
    super.didUpdateWidget(prima);
    if (widget.visibile && !prima.visibile) _guarda();
    if (!widget.visibile) _giro?.cancel();
  }

  @override
  void dispose() {
    _giro?.cancel();
    super.dispose();
  }

  /// Si guarda all'apertura, e ogni cinque secondi finche' la pagina e'
  /// davanti: il segnale del Wi-Fi cambia, e tornando dalla scelta delle reti
  /// la rete nuova deve comparire da sola.
  Future<void> _guarda() async {
    _giro?.cancel();
    _giro = Timer.periodic(const Duration(seconds: 5), (_) => _leggi());
    await _leggi();
    if (widget.parte == Sezione.zigbeeDelPannello) await _leggiLoZigbee();
  }

  Future<void> _leggi() async {
    try {
      final detto = await _canale.invokeMapMethod<String, Object?>('stato');
      if (!mounted || detto == null) return;
      setState(() => _stato = StatoDelPannello(detto));
    } catch (_) {
      /* Non sul pannello (o un'app di prima): la pagina dice quello che sa. */
    }
  }

  Future<Map<String, Object?>?> _allaCasa(Map<String, Object?> cosa) async {
    final filo = widget.collegamento.filo;
    if (filo == null) {
      setState(
        () => _guaio = inLingua(
          it: 'La casa non risponde adesso: riprova fra poco.',
          en: 'The home is not answering right now: try again shortly.',
        ),
      );
      return null;
    }
    try {
      final r = await filo.risultato({'type': 'ponte/pannello', ...cosa});
      return r is Map ? Map<String, Object?>.from(r) : <String, Object?>{};
    } catch (errore) {
      if (mounted) setState(() => _guaio = '$errore');
      return null;
    }
  }

  Future<void> _leggiLoZigbee() async {
    final r = await _allaCasa({'cosa': 'zigbee'});
    if (mounted && r != null) setState(() => _zigbee = r);
  }

  Future<void> _faiAllaCasa(Map<String, Object?> cosa) async {
    setState(() {
      _lavora = true;
      _guaio = '';
    });
    final r = await _allaCasa(cosa);
    if (!mounted) return;
    setState(() {
      _lavora = false;
      if (r != null && cosa['cosa'] == 'zigbee') _zigbee = r;
    });
  }

  @override
  Widget build(BuildContext context) {
    final stato = _stato;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
      children: [
        if (_guaio.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Text(
              _guaio,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
          ),
        switch (widget.parte) {
          Sezione.wifiDelPannello => _ilWifi(stato),
          Sezione.schermoDelPannello => _loSchermo(stato),
          Sezione.suonoDelPannello => _ilSuono(stato),
          Sezione.zigbeeDelPannello => _loZigbee(),
          Sezione.impostazioniDelPannello => _leImpostazioni(stato),
          _ => _leInformazioni(stato),
        },
      ],
    );
  }

  Widget _ilWifi(StatoDelPannello? stato) {
    final rete =
        stato?.rete ??
        (stato?.collegato == true
            ? inLingua(it: 'Wi-Fi collegato', en: 'Wi-Fi connected')
            : inLingua(it: 'Non collegato', en: 'Not connected'));
    final dettagli = [
      if (stato?.segnale != null)
        '${inLingua(it: 'segnale', en: 'signal')} ${stato!.comeVaIlSegnale} (${stato.segnale} dBm)',
      if (stato?.velocita != null) '${stato!.velocita} Mbps',
      if (stato?.ip != null) stato!.ip!,
    ].join(' · ');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Insegna('Wi-Fi'),
        Scheda(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
          /* Il tasto sotto la riga, non in coda: un tasto in coda a una
           * ListTile non ha misura, e la riga andava in errore. */
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ListTile(
                key: const Key('pannello-wifi'),
                leading: const Cerchietto(icona: Icons.wifi_rounded),
                title: Text(rete),
                subtitle: dettagli.isEmpty ? null : Text(dettagli),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: FilledButton.tonalIcon(
                    icon: const Icon(Icons.wifi_find_rounded),
                    onPressed: () => _canale.invokeMethod('apriWifi'),
                    label: Text(
                      inLingua(it: 'Cambia rete', en: 'Change network'),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        Text(
          inLingua(
            it: '«Cambia rete» apre la scelta delle reti di Android: scegli la rete, scrivi la password, e torna indietro. Se lo schermo non ha la freccia per tornare, fra tre minuti GdAHome torna davanti da sola.',
            en: '“Change network” opens Android\'s network list: pick the network, type the password, and come back. If the screen has no back arrow, GdAHome comes back to the front by itself in three minutes.',
          ),
          style: Theme.of(context).textTheme.bodySmall,
        ),
      ],
    );
  }

  Widget _loSchermo(StatoDelPannello? stato) {
    final luminosita = stato?.luminosita ?? 128;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Insegna(inLingua(it: 'Schermo', en: 'Screen')),
        Scheda(
          padding: const EdgeInsets.fromLTRB(6, 4, 6, 8),
          child: Column(
            children: [
              ListTile(
                leading: const Cerchietto(icona: Icons.brightness_6_rounded),
                title: Text(inLingua(it: 'Luminosità', en: 'Brightness')),
                subtitle: Slider(
                  key: const Key('pannello-luminosita'),
                  value: luminosita.clamp(1, 255).toDouble(),
                  min: 1,
                  max: 255,
                  onChanged: stato?.automatica == true
                      ? null
                      : (v) => setState(
                          () => _stato = StatoDelPannello({
                            ...?stato?.detto,
                            'luminosita': v.round(),
                          }),
                        ),
                  onChangeEnd: (v) =>
                      _canale.invokeMethod('luminosita', v.round()),
                ),
                trailing: Text('${(luminosita * 100 / 255).round()}%'),
              ),
              SwitchListTile(
                key: const Key('pannello-automatica'),
                secondary: const Cerchietto(
                  icona: Icons.brightness_auto_rounded,
                ),
                title: Text(
                  inLingua(it: 'Luminosità automatica', en: 'Auto brightness'),
                ),
                subtitle: Text(
                  inLingua(
                    it: 'dal sensore di luce del pannello',
                    en: 'from the panel\'s light sensor',
                  ),
                ),
                value: stato?.automatica ?? false,
                onChanged: stato?.puoScrivere == true
                    ? (si) async {
                        await _canale.invokeMethod('automatica', si);
                        await _leggi();
                      }
                    : null,
              ),
            ],
          ),
        ),
        if (stato != null && !stato.puoScrivere)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              inLingua(
                it: 'Per cambiare la luminosità di sistema serve un permesso che l\'add-on dà al prossimo aggiornamento del pannello. Intanto cambia quella di questa schermata.',
                en: 'Changing the system brightness needs a permission the add-on grants at the panel\'s next update. Meanwhile it changes this screen\'s.',
              ),
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ),
      ],
    );
  }

  Widget _ilSuono(StatoDelPannello? stato) {
    final massimo = (stato?.volumeMassimo ?? 15).clamp(1, 100);
    final volume = (stato?.volume ?? 0).clamp(0, massimo);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Insegna(inLingua(it: 'Suono', en: 'Sound')),
        Scheda(
          padding: const EdgeInsets.fromLTRB(6, 4, 6, 8),
          child: ListTile(
            leading: const Cerchietto(icona: Icons.volume_up_rounded),
            title: Text(inLingua(it: 'Volume', en: 'Volume')),
            subtitle: Slider(
              key: const Key('pannello-volume'),
              value: volume.toDouble(),
              min: 0,
              max: massimo.toDouble(),
              divisions: massimo,
              onChanged: (v) => setState(
                () => _stato = StatoDelPannello({
                  ...?stato?.detto,
                  'volume': v.round(),
                }),
              ),
              onChangeEnd: (v) => _canale.invokeMethod('volume', v.round()),
            ),
            trailing: Text('${(volume * 100 / massimo).round()}%'),
          ),
        ),
      ],
    );
  }

  Widget _loZigbee() {
    final z = _zigbee;
    final attivo = z?['attivo'] == true;
    final indirizzo = z?['indirizzo'] as String?;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Insegna(inLingua(it: 'Zigbee del pannello', en: 'Panel Zigbee')),
        Scheda(
          padding: const EdgeInsets.fromLTRB(6, 4, 6, 8),
          child: Column(
            children: [
              SwitchListTile(
                key: const Key('pannello-zigbee'),
                secondary: const Cerchietto(icona: Icons.hub_rounded),
                title: Text(
                  inLingua(
                    it: 'Chip Zigbee come coordinatore',
                    en: 'Zigbee chip as coordinator',
                  ),
                ),
                subtitle: Text(
                  z == null
                      ? inLingua(
                          it: 'Chiedo alla casa…',
                          en: 'Asking the home…',
                        )
                      : attivo && indirizzo != null
                      ? inLingua(
                          it: 'In rete: per ZHA socket://$indirizzo, per Zigbee2MQTT tcp://$indirizzo (adapter: ember)',
                          en: 'On the network: for ZHA socket://$indirizzo, for Zigbee2MQTT tcp://$indirizzo (adapter: ember)',
                        )
                      : inLingua(
                          it: 'Spento: il chip non è usato',
                          en: 'Off: the chip is not used',
                        ),
                ),
                value: attivo,
                onChanged: z == null || _lavora
                    ? null
                    : (si) => _faiAllaCasa({'cosa': 'zigbee', 'attivo': si}),
              ),
              ListTile(
                leading: const Cerchietto(icona: Icons.alt_route_rounded),
                title: Text(inLingua(it: 'Come router', en: 'As a router')),
                subtitle: Text(
                  inLingua(
                    it: 'Per allargare una rete Zigbee che c\'è già il chip va riprogrammato: arriva con un prossimo aggiornamento.',
                    en: 'To extend an existing Zigbee network the chip must be reflashed: it comes with a future update.',
                  ),
                ),
                enabled: false,
              ),
            ],
          ),
        ),
      ],
    );
  }

  /// Apre una pagina delle Impostazioni di Android (`IlPannello.PAGINE`).
  /// Se il pannello non ce l'ha, lo dice.
  Future<void> _apriAndroid(String pagina) async {
    bool aperta = false;
    try {
      aperta =
          await _canale.invokeMethod<bool>('apriImpostazioni', pagina) ?? false;
    } on PlatformException catch (_) {
    } on MissingPluginException catch (_) {}
    if (aperta || !mounted) return;
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        content: Text(
          inLingua(
            it: 'Questa pagina di Android non c\'è su questo pannello.',
            en: 'This Android page isn\'t on this panel.',
          ),
        ),
      ),
    );
  }

  /// «Impostazioni pannello»: l'ora del pannello in cima, e sotto tutte le
  /// pagine delle Impostazioni di Android.
  ///
  /// Dal campo: «l'orario va rimesso e serve Android». L'ora e il fuso si
  /// leggono qui, come li sa il pannello: se sono sbagliati si vede subito,
  /// e «Data e ora» porta dritti alla pagina di Android dove si rimettono.
  Widget _leImpostazioni(StatoDelPannello? stato) {
    final t = Theme.of(context).textTheme;
    final ora = stato?.ora;
    String due(int n) => n.toString().padLeft(2, '0');
    final scarto = stato?.scarto ?? Duration.zero;
    final segno = scarto.isNegative ? '−' : '+';
    final ore = scarto.inMinutes.abs() ~/ 60,
        minuti = scarto.inMinutes.abs() % 60;
    final gmt = 'GMT$segno$ore${minuti == 0 ? '' : ':${due(minuti)}'}';
    final dettagli = [
      if (ora != null) '${due(ora.day)}/${due(ora.month)}/${ora.year}',
      if (stato?.fuso != null) '${stato!.fuso} ($gmt)',
      if (stato?.oraAutomatica == true)
        inLingua(it: 'ora dalla rete', en: 'time from the network'),
      if (stato?.oraAutomatica == false)
        inLingua(it: 'ora messa a mano', en: 'time set by hand'),
    ].join(' · ');
    final pagine = stato?.pagine;
    Widget voce(String pagina, IconData icona, String titolo, String sotto) {
      final presente = pagine == null || pagine.contains(pagina);
      return ListTile(
        key: Key('android-$pagina'),
        enabled: presente,
        leading: Cerchietto(icona: icona),
        title: Text(titolo),
        subtitle: Text(
          presente
              ? sotto
              : inLingua(
                  it: 'Non c\'è su questo pannello',
                  en: 'Not on this panel',
                ),
        ),
        trailing: const Icon(Icons.open_in_new_rounded, size: 20),
        onTap: () => _apriAndroid(pagina),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Insegna(inLingua(it: 'Data e ora', en: 'Date and time')),
        Scheda(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ListTile(
                key: const Key('pannello-ora'),
                leading: const Cerchietto(icona: Icons.schedule_rounded),
                title: Text(
                  ora == null ? '—' : '${due(ora.hour)}:${due(ora.minute)}',
                  style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
                ),
                subtitle: dettagli.isEmpty ? null : Text(dettagli),
              ),
              if (stato?.oraAutomatica == false)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                  child: Text(
                    inLingua(
                      it:
                          'Consiglio: in «Data e ora» accendi «Data e ora automatiche» '
                          'e scegli il fuso orario: il pannello la tiene giusta da solo.',
                      en:
                          'Tip: in “Date and time” turn on “Automatic date and time” '
                          'and pick the time zone: the panel keeps it right by itself.',
                    ),
                    style: t.bodySmall,
                  ),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: FilledButton.tonalIcon(
                    key: const Key('pannello-cambia-ora'),
                    icon: const Icon(Icons.edit_calendar_rounded),
                    onPressed: () => _apriAndroid('dataOra'),
                    label: Text(
                      inLingua(
                        it: 'Cambia data, ora e fuso',
                        en: 'Change date, time and zone',
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Insegna(
          inLingua(it: 'Impostazioni di Android', en: 'Android settings'),
        ),
        Scheda(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
          child: Column(
            children: [
              voce(
                'tutte',
                Icons.settings_rounded,
                inLingua(it: 'Tutte le impostazioni', en: 'All settings'),
                inLingua(
                  it: 'La pagina principale di Android',
                  en: 'Android\'s main page',
                ),
              ),
              voce(
                'wifi',
                Icons.wifi_rounded,
                'Wi-Fi',
                inLingua(it: 'Reti e password', en: 'Networks and passwords'),
              ),
              voce(
                'reti',
                Icons.lan_rounded,
                inLingua(it: 'Rete e Internet', en: 'Network & internet'),
                inLingua(
                  it: 'Ethernet, modalità aereo, VPN',
                  en: 'Ethernet, airplane mode, VPN',
                ),
              ),
              voce(
                'bluetooth',
                Icons.bluetooth_rounded,
                'Bluetooth',
                inLingua(it: 'Dispositivi vicini', en: 'Nearby devices'),
              ),
              voce(
                'schermo',
                Icons.brightness_6_rounded,
                inLingua(it: 'Display', en: 'Display'),
                inLingua(
                  it: 'Luminosità, spegnimento, carattere',
                  en: 'Brightness, sleep, font',
                ),
              ),
              voce(
                'suono',
                Icons.volume_up_rounded,
                inLingua(it: 'Suoni', en: 'Sound'),
                inLingua(it: 'Volumi e toni', en: 'Volumes and tones'),
              ),
              voce(
                'dataOra',
                Icons.schedule_rounded,
                inLingua(it: 'Data e ora', en: 'Date and time'),
                inLingua(
                  it: 'Ora automatica, fuso orario, formato',
                  en: 'Automatic time, time zone, format',
                ),
              ),
              voce(
                'lingua',
                Icons.translate_rounded,
                inLingua(it: 'Lingua', en: 'Language'),
                inLingua(it: 'Lingua e regione', en: 'Language and region'),
              ),
              voce(
                'tastiera',
                Icons.keyboard_rounded,
                inLingua(it: 'Tastiera', en: 'Keyboard'),
                inLingua(
                  it: 'Tastiere e inserimento',
                  en: 'Keyboards and input',
                ),
              ),
              voce(
                'app',
                Icons.apps_rounded,
                'App',
                inLingua(it: 'App installate', en: 'Installed apps'),
              ),
              voce(
                'memoria',
                Icons.sd_storage_rounded,
                inLingua(it: 'Memoria', en: 'Storage'),
                inLingua(
                  it: 'Spazio occupato e libero',
                  en: 'Used and free space',
                ),
              ),
              voce(
                'accessibilita',
                Icons.accessibility_new_rounded,
                inLingua(it: 'Accessibilità', en: 'Accessibility'),
                inLingua(
                  it: 'Dimensione del testo, contrasto',
                  en: 'Text size, contrast',
                ),
              ),
              voce(
                'sicurezza',
                Icons.lock_rounded,
                inLingua(it: 'Sicurezza', en: 'Security'),
                inLingua(it: 'Blocco schermo', en: 'Screen lock'),
              ),
              voce(
                'sviluppatori',
                Icons.developer_mode_rounded,
                inLingua(it: 'Opzioni sviluppatore', en: 'Developer options'),
                inLingua(it: 'Debug ADB', en: 'ADB debugging'),
              ),
              voce(
                'info',
                Icons.info_rounded,
                inLingua(it: 'Info dispositivo', en: 'About device'),
                inLingua(
                  it: 'Modello, versione di Android',
                  en: 'Model, Android version',
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        Text(
          inLingua(
            it:
                'Le pagine sono quelle di Android. Fatto quello che serve, torna '
                'indietro; se lo schermo non ha la freccia per tornare, fra '
                'cinque minuti GdAHome torna davanti da sola.',
            en:
                'These are Android\'s own pages. When you are done, go back; if '
                'the screen has no back arrow, GdAHome comes back to the front '
                'by itself in five minutes.',
          ),
          style: t.bodySmall,
        ),
      ],
    );
  }

  Widget _leInformazioni(StatoDelPannello? stato) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Insegna(inLingua(it: 'Il pannello', en: 'The panel')),
        Scheda(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
          child: Column(
            children: [
              if (stato != null && stato.modello.isNotEmpty)
                ListTile(
                  leading: const Cerchietto(icona: Icons.tablet_rounded),
                  title: Text(stato.modello),
                  subtitle: Text('Android ${stato.android ?? '?'}'),
                ),
              if (stato?.ip != null)
                ListTile(
                  leading: const Cerchietto(icona: Icons.lan_rounded),
                  title: Text(stato!.ip!),
                  subtitle: Text(inLingua(it: 'indirizzo', en: 'address')),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        /* L'aggiornamento parte da solo (poco dopo che l'add-on si aggiorna, poi
         * ogni sei ore); questo lo chiede adesso. Lo fa l'add-on: installa
         * sopra, e l'app si riapre da sola. */
        FilledButton.tonalIcon(
          key: const Key('pannello-aggiorna'),
          icon: const Icon(Icons.system_update_alt_rounded),
          label: Text(
            inLingua(it: 'Aggiorna il software', en: 'Update the software'),
          ),
          onPressed: _lavora
              ? null
              : () async {
                  await _faiAllaCasa({'cosa': 'aggiorna'});
                  if (!mounted || _guaio.isNotEmpty) return;
                  ScaffoldMessenger.maybeOf(context)?.showSnackBar(
                    SnackBar(
                      content: Text(
                        inLingua(
                          it:
                              'Aggiornamento partito: se c\'è qualcosa di nuovo, '
                              'l\'app si chiude e si riapre da sola.',
                          en:
                              'Update started: if there is something new, '
                              'the app closes and reopens by itself.',
                        ),
                      ),
                    ),
                  );
                },
        ),
        const SizedBox(height: 12),
        FilledButton.tonalIcon(
          key: const Key('pannello-riavvia'),
          icon: const Icon(Icons.restart_alt_rounded),
          label: Text(
            inLingua(it: 'Riavvia il pannello', en: 'Restart the panel'),
          ),
          onPressed: _lavora
              ? null
              : () async {
                  final si = await showDialog<bool>(
                    context: context,
                    builder: (c) => AlertDialog(
                      title: Text(
                        inLingua(
                          it: 'Riavviare il pannello?',
                          en: 'Restart the panel?',
                        ),
                      ),
                      content: Text(
                        inLingua(
                          it: 'Si spegne e si riaccende: torna in un minuto.',
                          en: 'It turns off and on again: back in a minute.',
                        ),
                      ),
                      actions: [
                        TextButton(
                          onPressed: () => Navigator.pop(c, false),
                          child: Text(inLingua(it: 'Annulla', en: 'Cancel')),
                        ),
                        FilledButton(
                          onPressed: () => Navigator.pop(c, true),
                          child: Text(inLingua(it: 'Riavvia', en: 'Restart')),
                        ),
                      ],
                    ),
                  );
                  if (si == true) await _faiAllaCasa({'cosa': 'riavvia'});
                },
        ),
        const SizedBox(height: 12),
        /* «C'e' un modo per uscire da GdA dall'app? Perche' da pannello non me
         * lo fa fare.» Senza l'ADB di rete l'add-on non arriva al pannello, e
         * togliere GdAHome passa da li'. Questo apre il software del
         * produttore dal pannello stesso, senza la casa: da li' si riaccende
         * l'ADB (`IlPannello.apriProduttore`). */
        OutlinedButton.icon(
          key: const Key('pannello-produttore'),
          icon: const Icon(Icons.exit_to_app_rounded),
          label: Text(
            inLingua(
              it: 'Apri il software del produttore',
              en: 'Open the manufacturer\'s software',
            ),
          ),
          onPressed: () async {
            final si = await showDialog<bool>(
              context: context,
              builder: (c) => AlertDialog(
                title: Text(
                  inLingua(
                    it: 'Aprire il software del produttore?',
                    en: 'Open the manufacturer\'s software?',
                  ),
                ),
                content: Text(
                  inLingua(
                    it:
                        'Si apre la schermata del produttore del pannello, '
                        'senza togliere GdAHome. Da lì puoi riaccendere '
                        'l\'ADB di rete (sullo Shelly: Impostazioni › '
                        'Generali › Info dispositivo, tocca la revisione '
                        'hardware (H) e la versione del firmware (F) così: '
                        'H F H H F F F F) '
                        'e poi, dalla console dell\'add-on, «Rimetti il '
                        'software del produttore». Fra tre minuti GdAHome '
                        'torna davanti da sola.',
                    en:
                        'The panel maker\'s screen opens, without removing '
                        'GdAHome. From there you can turn network ADB back '
                        'on (on Shelly: Settings › General › About device, tap '
                        'the hardware revision (H) and the firmware version '
                        '(F) like this: H F H H F F F F) and then, from the '
                        'add-on console, '
                        '“Put the maker\'s software back”. In three minutes '
                        'GdAHome comes back to the front by itself.',
                  ),
                ),
                actions: [
                  TextButton(
                    onPressed: () => Navigator.pop(c, false),
                    child: Text(inLingua(it: 'Annulla', en: 'Cancel')),
                  ),
                  FilledButton(
                    onPressed: () => Navigator.pop(c, true),
                    child: Text(inLingua(it: 'Apri', en: 'Open')),
                  ),
                ],
              ),
            );
            if (si != true) return;
            String? aperto;
            try {
              aperto = await _canale.invokeMethod<String>('apriProduttore');
            } on PlatformException catch (_) {
            } on MissingPluginException catch (_) {}
            if ((aperto ?? '').isNotEmpty || !mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  inLingua(
                    it: 'Su questo pannello non trovo il software del produttore.',
                    en: 'I can\'t find the manufacturer\'s software on this panel.',
                  ),
                ),
              ),
            );
          },
        ),
      ],
    );
  }
}
