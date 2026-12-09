/// «Backup e trasloco»: la valigia di GdAHome, fatta da questa casa e tenuta
/// nel telefono, da aprire qui o su una casa nuova.
///
/// Solo per chi amministra (il ponte agli altri dice no) e solo nell'app: la
/// valigia la porta il telefono, e nel browser una cartella dove tenerla non
/// c'e'. Il perche' di tutto sta in `casa/la_valigia.dart` e, per quello che
/// entra e non entra, in `ponte/src/valigia.js`.
library;

import 'dart:async';

import 'package:flutter/material.dart';

import '../casa/collegamento.dart';
import '../casa/la_valigia.dart';
import '../casa/segnalazioni.dart' show spiegaLErrore;
import '../parole.dart';
import '../ponte/errori.dart';
import '../ponte/filo.dart';
import '../vestito/pezzi.dart';
import '../vestito/quanto_e_largo.dart';

const double _quantoLarga = 760;

class SchermataDellaValigia extends StatefulWidget {
  const SchermataDellaValigia({
    super.key,
    required this.collegamento,
    this.valigie,
    this.visibile = true,
  });

  final Collegamento collegamento;

  /// Dove stanno le valigie in questo telefono; nelle prove, una cartella a
  /// parte.
  final ValigieDelTelefono? valigie;
  final bool visibile;

  @override
  State<SchermataDellaValigia> createState() => _SchermataDellaValigiaState();
}

class _SchermataDellaValigiaState extends State<SchermataDellaValigia> {
  late final ValigieDelTelefono _valigie =
      widget.valigie ?? ValigieDelTelefono();
  List<UnaValigiaQui> _qui = const [];
  bool _letto = false;

  Filo? get _presa {
    final filo = widget.collegamento.filo;
    return filo != null && filo.dentro ? filo : null;
  }

  @override
  void initState() {
    super.initState();
    if (widget.visibile) unawaited(_leggi());
  }

  @override
  void didUpdateWidget(SchermataDellaValigia vecchia) {
    super.didUpdateWidget(vecchia);
    if (widget.visibile && !vecchia.visibile) unawaited(_leggi());
  }

  Future<void> _leggi() async {
    try {
      final qui = await _valigie.elenco();
      if (mounted) {
        setState(() {
          _qui = qui;
          _letto = true;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _letto = true);
    }
  }

  void _dici(String testo) =>
      ScaffoldMessenger.maybeOf(context)
          ?.showSnackBar(SnackBar(content: Text(testo)));

  Future<void> _fai() async {
    final filo = _presa;
    if (filo == null) {
      _dici(
        inLingua(it: 'La casa non è collegata.', en: 'Home isn\'t connected.'),
      );
      return;
    }
    final fatta = await showModalBottomSheet<UnaValigiaQui>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      builder: (_) => FaiLaValigia(valigia: LaValigia(filo), valigie: _valigie),
    );
    if (fatta == null || !mounted) return;
    await _leggi();
    _dici(
      inLingua(
        it: 'Backup salvato in questo telefono.',
        en: 'Backup saved on this phone.',
      ),
    );
  }

  Future<void> _apri(UnaValigiaQui quale) async {
    final filo = _presa;
    if (filo == null) {
      _dici(
        inLingua(it: 'La casa non è collegata.', en: 'Home isn\'t connected.'),
      );
      return;
    }
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      isDismissible: false,
      builder: (_) => ApriLaValigia(
        quale: quale,
        valigia: LaValigia(filo),
        valigie: _valigie,
      ),
    );
  }

  Future<void> _togli(UnaValigiaQui quale) async {
    final si =
        await showDialog<bool>(
          context: context,
          builder: (contesto) => AlertDialog(
            title: Text(
              inLingua(it: 'Eliminare il backup?', en: 'Delete the backup?'),
            ),
            content: Text(
              inLingua(
                it:
                    'Il backup del ${giornoDetto(quale.dentro.fattaIl)} '
                    'sparisce da questo telefono.',
                en:
                    'The backup from ${giornoDetto(quale.dentro.fattaIl)} '
                    'is removed from this phone.',
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(contesto, false),
                child: Text(inLingua(it: 'Annulla', en: 'Cancel')),
              ),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: Theme.of(contesto).colorScheme.error,
                  foregroundColor: Theme.of(contesto).colorScheme.onError,
                ),
                onPressed: () => Navigator.pop(contesto, true),
                child: Text(inLingua(it: 'Elimina', en: 'Delete')),
              ),
            ],
          ),
        ) ??
        false;
    if (!si) return;
    await _valigie.togli(quale.id);
    await _leggi();
  }

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    return QuantoCiSta(
      quanto: _quantoLarga,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: [
          Scheda(
            colore: colori.primaryContainer.withValues(alpha: 0.5),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Cerchietto(icona: Icons.luggage_rounded, lato: 44),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Text(
                        inLingua(
                          it: 'Un backup di GdAHome, nel telefono',
                          en: 'A GdAHome backup, on your phone',
                        ),
                        style: testi.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  inLingua(
                    it:
                        'Plance, automazioni, storici di energia e clima e '
                        'foto delle stanze, chiusi con una parola che scegli '
                        'tu. Lo apri qui dopo un guaio, o su un Home '
                        'Assistant nuovo per traslocare.',
                    en:
                        'Dashboards, automations, energy and climate history '
                        'and room photos, locked with a password you choose. '
                        'Open it here after a mishap, or on a new Home '
                        'Assistant to move house.',
                  ),
                  style: testi.bodyMedium?.copyWith(
                    color: colori.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: _fai,
                    icon: const Icon(Icons.save_alt_rounded),
                    label: Text(
                      inLingua(it: 'Fai il backup', en: 'Back up now'),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 22),
          Insegna(
            inLingua(
              it: 'I backup in questo telefono',
              en: 'Backups on this phone',
            ),
          ),
          if (!_letto)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_qui.isEmpty)
            Scheda(
              child: Text(
                inLingua(
                  it:
                      'Ancora nessuno. Il primo lo fai qui sopra, e resta '
                      'in questo telefono finché non lo elimini.',
                  en:
                      'None yet. Make the first one above: it stays on this '
                      'phone until you delete it.',
                ),
                style: testi.bodyMedium?.copyWith(
                  color: colori.onSurfaceVariant,
                ),
              ),
            )
          else
            for (final una in _qui) ...[
              _RigaDellaValigia(
                quale: una,
                quandoApri: () => _apri(una),
                quandoTogli: () => _togli(una),
              ),
              const SizedBox(height: 10),
            ],
          const SizedBox(height: 18),
          _CosaCe(),
        ],
      ),
    );
  }
}

class _RigaDellaValigia extends StatelessWidget {
  const _RigaDellaValigia({
    required this.quale,
    required this.quandoApri,
    required this.quandoTogli,
  });

  final UnaValigiaQui quale;
  final VoidCallback quandoApri;
  final VoidCallback quandoTogli;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final dentro = quale.dentro;
    return Scheda(
      padding: const EdgeInsets.fromLTRB(14, 12, 8, 12),
      child: Row(
        children: [
          Cerchietto(
            icona: Icons.inventory_2_rounded,
            lato: 40,
            fondo: colori.secondaryContainer,
            colore: colori.onSecondaryContainer,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  dentro.casa.isEmpty
                      ? inLingua(it: 'Casa', en: 'Home')
                      : dentro.casa,
                  style: testi.titleSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  [
                    giornoDetto(dentro.fattaIl),
                    pesoDetto(quale.byte),
                  ].join(' · '),
                  style: testi.bodySmall?.copyWith(
                    color: colori.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  cosaCeDetto(dentro),
                  style: testi.bodySmall?.copyWith(
                    color: colori.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          TextButton(
            onPressed: quandoApri,
            child: Text(inLingua(it: 'Apri qui', en: 'Restore here')),
          ),
          IconButton(
            tooltip: inLingua(it: 'Elimina il backup', en: 'Delete backup'),
            onPressed: quandoTogli,
            icon: const Icon(Icons.delete_outline_rounded),
          ),
        ],
      ),
    );
  }
}

class _CosaCe extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    Widget riga(IconData icona, Color tinta, String testo) => Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icona, size: 18, color: tinta),
          const SizedBox(width: 10),
          Expanded(child: Text(testo, style: testi.bodySmall)),
        ],
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Insegna(inLingua(it: 'Cosa c\'è dentro', en: 'What\'s inside')),
        riga(
          Icons.check_circle_rounded,
          const Color(0xFF16A34A),
          inLingua(
            it:
                'Le plance, le automazioni facili, quello che GdAHome ha '
                'imparato della casa, i viaggi, gli storici di energia e '
                'clima, le foto delle stanze e del riposo (fino a 20 MB).',
            en:
                'Dashboards, easy automations, what GdAHome has learned '
                'about your home, trips, energy and climate history, room '
                'and screensaver photos (up to 20 MB).',
          ),
        ),
        riga(
          Icons.block_rounded,
          colori.error,
          inLingua(
            it:
                'Mai le chiavi: i telefoni abbinati, i pannelli a muro, le '
                'chiavi dei fornitori di energia. Su una casa nuova i '
                'telefoni e i pannelli si abbinano di nuovo.',
            en:
                'Never the keys: paired phones, wall panels, energy '
                'provider keys. On a new home, phones and panels pair '
                'again.',
          ),
        ),
        riga(
          Icons.info_outline_rounded,
          colori.onSurfaceVariant,
          inLingua(
            it:
                'I dispositivi e le automazioni di Home Assistant stanno nei '
                'backup di Home Assistant: per traslocare tutto, prima '
                'quelli, poi questo.',
            en:
                'Home Assistant devices and automations live in Home '
                'Assistant\'s own backups: to move everything, restore '
                'those first, then this one.',
          ),
        ),
      ],
    );
  }
}

/// Il foglio per fare la valigia: la parola, due volte, e le foto sì o no.
class FaiLaValigia extends StatefulWidget {
  const FaiLaValigia({super.key, required this.valigia, required this.valigie});

  final LaValigia valigia;
  final ValigieDelTelefono valigie;

  @override
  State<FaiLaValigia> createState() => _FaiLaValigiaState();
}

class _FaiLaValigiaState extends State<FaiLaValigia> {
  final _parola = TextEditingController();
  final _ancora = TextEditingController();
  bool _conLeFoto = true;
  bool _nascosta = true;
  double? _quanto;
  String? _perche;

  @override
  void initState() {
    super.initState();
    _parola.addListener(() => setState(() {}));
    _ancora.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _parola.dispose();
    _ancora.dispose();
    super.dispose();
  }

  bool get _pronta =>
      _quanto == null &&
      _parola.text.length >= parolaMinima &&
      _parola.text == _ancora.text;

  Future<void> _fai() async {
    setState(() {
      _quanto = 0;
      _perche = null;
    });
    try {
      final fatta = await widget.valigia.fai(
        parola: _parola.text,
        conLeFoto: _conLeFoto,
        quanto: (quanto) {
          if (mounted) setState(() => _quanto = quanto);
        },
      );
      final tenuta = await widget.valigie.tieni(fatta);
      if (mounted) Navigator.pop(context, tenuta);
    } catch (errore) {
      if (mounted) {
        setState(() {
          _quanto = null;
          _perche = spiegaLaValigia(errore);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final diverse =
        _ancora.text.isNotEmpty &&
        _parola.text.isNotEmpty &&
        _ancora.text != _parola.text;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: _NelFoglio(
        quanto: 560,
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          children: [
            Text(
              inLingua(it: 'Fai il backup', en: 'Back up now'),
              style: testi.titleLarge?.copyWith(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Text(
              inLingua(
                it:
                    'Scegli una parola per chiuderlo: serve per aprirlo, e '
                    'non la tiene nessuno. Se la dimentichi, il backup non '
                    'si apre più.',
                en:
                    'Choose a password to lock it: you need it to open it, '
                    'and nobody keeps it. If you forget it, the backup '
                    'can\'t be opened.',
              ),
              style: testi.bodyMedium?.copyWith(color: colori.onSurfaceVariant),
            ),
            const SizedBox(height: 18),
            TextField(
              controller: _parola,
              obscureText: _nascosta,
              enabled: _quanto == null,
              autocorrect: false,
              enableSuggestions: false,
              decoration: InputDecoration(
                labelText: inLingua(it: 'Parola', en: 'Password'),
                helperText: inLingua(
                  it: 'Almeno $parolaMinima caratteri',
                  en: 'At least $parolaMinima characters',
                ),
                border: const OutlineInputBorder(),
                suffixIcon: IconButton(
                  tooltip: inLingua(it: 'Mostra', en: 'Show'),
                  onPressed: () => setState(() => _nascosta = !_nascosta),
                  icon: Icon(
                    _nascosta
                        ? Icons.visibility_rounded
                        : Icons.visibility_off_rounded,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _ancora,
              obscureText: _nascosta,
              enabled: _quanto == null,
              autocorrect: false,
              enableSuggestions: false,
              decoration: InputDecoration(
                labelText: inLingua(it: 'Ancora una volta', en: 'Once more'),
                errorText: diverse
                    ? inLingua(
                        it: 'Le due parole non sono uguali',
                        en: 'The passwords don\'t match',
                      )
                    : null,
                border: const OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 6),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(inLingua(it: 'Con le foto', en: 'Include photos')),
              subtitle: Text(
                inLingua(
                  it: 'Le foto delle stanze e del riposo, fino a 20 MB',
                  en: 'Room and screensaver photos, up to 20 MB',
                ),
              ),
              value: _conLeFoto,
              onChanged: _quanto == null
                  ? (acceso) => setState(() => _conLeFoto = acceso)
                  : null,
            ),
            if (_perche != null) ...[
              const SizedBox(height: 8),
              Text(_perche!, style: TextStyle(color: colori.error)),
            ],
            const SizedBox(height: 18),
            if (_quanto != null) ...[
              LinearProgressIndicator(
                value: _quanto == 0 ? null : _quanto,
                borderRadius: BorderRadius.circular(99),
              ),
              const SizedBox(height: 8),
              Text(
                _quanto == 0
                    ? inLingua(
                        it: 'La casa prepara il backup…',
                        en: 'Your home is preparing the backup…',
                      )
                    : inLingua(
                        it: 'Arriva nel telefono…',
                        en: 'Coming to your phone…',
                      ),
                textAlign: TextAlign.center,
                style: testi.bodySmall,
              ),
            ] else
              FilledButton.icon(
                onPressed: _pronta ? _fai : null,
                icon: const Icon(Icons.lock_rounded),
                label: Text(
                  inLingua(it: 'Chiudi e salva', en: 'Lock and save'),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Il foglio per aprire una valigia: la parola, cosa c'e' dentro, e la
/// conferma — perche' sostituisce quello che c'e'.
class ApriLaValigia extends StatefulWidget {
  const ApriLaValigia({
    super.key,
    required this.quale,
    required this.valigia,
    required this.valigie,
  });

  final UnaValigiaQui quale;
  final LaValigia valigia;
  final ValigieDelTelefono valigie;

  @override
  State<ApriLaValigia> createState() => _ApriLaValigiaState();
}

enum _Passo { parola, portando, guardata, aprendo, aperta }

class _ApriLaValigiaState extends State<ApriLaValigia> {
  final _parola = TextEditingController();
  _Passo _passo = _Passo.parola;
  double _quanto = 0;
  DentroLaValigia? _dentro;
  bool _riavvio = false;
  String? _perche;

  @override
  void initState() {
    super.initState();
    _parola.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _parola.dispose();
    super.dispose();
  }

  Future<void> _guarda() async {
    setState(() {
      _passo = _Passo.portando;
      _quanto = 0;
      _perche = null;
    });
    try {
      final byte = await widget.valigie.leggi(widget.quale.id);
      await widget.valigia.porta(
        byte,
        quanto: (quanto) {
          if (mounted) setState(() => _quanto = quanto);
        },
      );
      final dentro = await widget.valigia.guarda(_parola.text);
      if (!mounted) return;
      setState(() {
        _dentro = dentro;
        _passo = _Passo.guardata;
      });
    } catch (errore) {
      if (mounted) {
        setState(() {
          _passo = _Passo.parola;
          _perche = spiegaLaValigia(errore);
        });
      }
    }
  }

  Future<void> _apri() async {
    setState(() {
      _passo = _Passo.aprendo;
      _perche = null;
    });
    try {
      final riavvio = await widget.valigia.apri(_parola.text);
      if (!mounted) return;
      setState(() {
        _riavvio = riavvio;
        _passo = _Passo.aperta;
      });
    } catch (errore) {
      if (mounted) {
        setState(() {
          _passo = _Passo.guardata;
          _perche = spiegaLaValigia(errore);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final dentro = _dentro;
    final occupata = _passo == _Passo.portando || _passo == _Passo.aprendo;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: _NelFoglio(
        quanto: 560,
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          children: [
            Text(
              inLingua(it: 'Apri il backup', en: 'Restore the backup'),
              style: testi.titleLarge?.copyWith(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Text(
              [
                if (widget.quale.dentro.casa.isNotEmpty)
                  widget.quale.dentro.casa,
                giornoDetto(widget.quale.dentro.fattaIl),
              ].join(' · '),
              style: testi.bodyMedium?.copyWith(color: colori.onSurfaceVariant),
            ),
            const SizedBox(height: 18),
            if (_passo == _Passo.aperta)
              _Aperta(riavvio: _riavvio)
            else ...[
              if (dentro == null)
                TextField(
                  controller: _parola,
                  obscureText: true,
                  enabled: !occupata,
                  autocorrect: false,
                  enableSuggestions: false,
                  decoration: InputDecoration(
                    labelText: inLingua(
                      it: 'La parola del backup',
                      en: 'The backup password',
                    ),
                    border: const OutlineInputBorder(),
                  ),
                )
              else
                Scheda(
                  colore: colori.secondaryContainer.withValues(alpha: 0.5),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        inLingua(it: 'Dentro c\'è', en: 'Inside'),
                        style: testi.titleSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(cosaCeDetto(dentro), style: testi.bodyMedium),
                      const SizedBox(height: 12),
                      Text(
                        inLingua(
                          it:
                              'Prende il posto di plance, automazioni facili '
                              'e storici di questa casa. Quello che c\'è adesso '
                              'resta da parte nell\'add-on. GdAHome si '
                              'riavvia: l\'app si ricollega da sola.',
                          en:
                              'It replaces this home\'s dashboards, easy '
                              'automations and history. What\'s there now is '
                              'kept aside in the add-on. GdAHome restarts: '
                              'the app reconnects on its own.',
                        ),
                        style: testi.bodySmall?.copyWith(
                          color: colori.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              if (_perche != null) ...[
                const SizedBox(height: 8),
                Text(_perche!, style: TextStyle(color: colori.error)),
              ],
              const SizedBox(height: 18),
              if (occupata) ...[
                LinearProgressIndicator(
                  value: _passo == _Passo.portando && _quanto > 0
                      ? _quanto
                      : null,
                  borderRadius: BorderRadius.circular(99),
                ),
                const SizedBox(height: 8),
                Text(
                  _passo == _Passo.portando
                      ? inLingua(
                          it: 'Il backup va alla casa…',
                          en: 'Sending the backup to your home…',
                        )
                      : inLingua(it: 'Si apre…', en: 'Opening…'),
                  textAlign: TextAlign.center,
                  style: testi.bodySmall,
                ),
              ] else
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => Navigator.pop(context),
                        child: Text(inLingua(it: 'Annulla', en: 'Cancel')),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: dentro == null
                          ? FilledButton(
                              onPressed: _parola.text.isEmpty ? null : _guarda,
                              child: Text(
                                inLingua(it: 'Continua', en: 'Continue'),
                              ),
                            )
                          : FilledButton(
                              onPressed: _apri,
                              child: Text(
                                inLingua(it: 'Apri qui', en: 'Restore here'),
                              ),
                            ),
                    ),
                  ],
                ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Aperta extends StatelessWidget {
  const _Aperta({required this.riavvio});

  final bool riavvio;

  @override
  Widget build(BuildContext context) {
    final testi = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Center(
          child: Cerchietto(
            icona: Icons.check_rounded,
            lato: 64,
            fondo: Color(0x2916A34A),
            colore: Color(0xFF16A34A),
          ),
        ),
        const SizedBox(height: 14),
        Text(
          riavvio
              ? inLingua(
                  it:
                      'Fatto. GdAHome si sta riavviando: fra un minuto la '
                      'casa torna con quello che c\'era nel backup.',
                  en:
                      'Done. GdAHome is restarting: in a minute your home '
                      'comes back with what was in the backup.',
                )
              : inLingua(
                  it:
                      'Fatto. Il backup si apre al prossimo avvio di GdAHome: '
                      'riavvialo dalla scheda dell\'add-on in Home Assistant.',
                  en:
                      'Done. The backup opens the next time GdAHome starts: '
                      'restart it from the add-on page in Home Assistant.',
                ),
          textAlign: TextAlign.center,
          style: testi.bodyLarge,
        ),
        const SizedBox(height: 18),
        FilledButton(
          onPressed: () => Navigator.pop(context),
          child: Text(inLingua(it: 'Chiudi', en: 'Close')),
        ),
      ],
    );
  }
}

const _mesi = [
  ('gen', 'Jan'), ('feb', 'Feb'), ('mar', 'Mar'), ('apr', 'Apr'), //
  ('mag', 'May'), ('giu', 'Jun'), ('lug', 'Jul'), ('ago', 'Aug'),
  ('set', 'Sep'), ('ott', 'Oct'), ('nov', 'Nov'), ('dic', 'Dec'),
];

/// «9 dic 2026, 18:30».
String giornoDetto(DateTime quando) {
  final locale = quando.toLocal();
  final ora = '${locale.hour}:${locale.minute.toString().padLeft(2, '0')}';
  final (it, en) = _mesi[locale.month - 1];
  return inLingua(
    it: '${locale.day} $it ${locale.year}, $ora',
    en: '$en ${locale.day} ${locale.year}, $ora',
  );
}

/// «820 KB», «3,4 MB».
String pesoDetto(int byte) {
  if (byte < 1024 * 1024) {
    return '${(byte / 1024).ceil()} KB';
  }
  final mega = (byte / (1024 * 1024)).toStringAsFixed(1);
  return '${inLingua(it: mega.replaceAll('.', ','), en: mega)} MB';
}

/// «2 plance · automazioni · storici · 14 foto».
String cosaCeDetto(DentroLaValigia dentro) => [
  inLingua(
    it: dentro.plance == 1 ? '1 plancia' : '${dentro.plance} plance',
    en: dentro.plance == 1 ? '1 dashboard' : '${dentro.plance} dashboards',
  ),
  if (dentro.conLeAutomazioni) inLingua(it: 'automazioni', en: 'automations'),
  if (dentro.conGliStorici) inLingua(it: 'storici', en: 'history'),
  if (dentro.foto > 0)
    inLingua(
      it: dentro.foto == 1 ? '1 foto' : '${dentro.foto} foto',
      en: dentro.foto == 1 ? '1 photo' : '${dentro.foto} photos',
    ),
].join(' · ');

/// Un no del ponte, detto per chi lo legge.
String spiegaLaValigia(Object errore) {
  if (errore is ComandoRifiutato) {
    switch (errore.codice) {
      case 'unauthorized':
        return inLingua(
          it: 'Solo chi amministra la casa può fare e aprire i backup.',
          en: 'Only home administrators can back up and restore.',
        );
      case 'parola_corta':
        return inLingua(
          it: 'La parola deve avere almeno $parolaMinima caratteri.',
          en: 'The password needs at least $parolaMinima characters.',
        );
      case 'parola_sbagliata':
        return inLingua(
          it: 'La parola non è quella giusta.',
          en: 'That\'s not the right password.',
        );
      case 'valigia_illegibile':
        return inLingua(
          it: 'Questo backup non si legge: ${errore.spiegazione}',
          en: 'This backup can\'t be read: ${errore.spiegazione}',
        );
      case 'unknown_command':
        return inLingua(
          it: 'Aggiorna l\'add-on GdAHome per fare i backup dall\'app.',
          en: 'Update the GdAHome add-on to back up from the app.',
        );
    }
  }
  return spiegaLErrore(errore);
}

/// Un foglio che sale dal basso: alto quanto quello che ha dentro, e non piu'
/// largo di [quanto]. `QuantoCiSta` mette in mezzo anche in altezza, e il
/// foglio saliva fino in cima con il contenuto a meta'.
class _NelFoglio extends StatelessWidget {
  const _NelFoglio({required this.quanto, required this.child});

  final double quanto;
  final Widget child;

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.topCenter,
    heightFactor: 1,
    child: ConstrainedBox(
      constraints: BoxConstraints(maxWidth: quanto),
      child: child,
    ),
  );
}
