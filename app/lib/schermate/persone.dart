/// «Persone e permessi»: chi entra in questa casa, con che ruolo, e gli ospiti.
///
/// Solo per chi amministra: il ponte agli altri risponde no
/// (`ponte/src/le-persone.js`), e la voce del menu non la vedono nemmeno.
///
/// I ruoli non si cambiano da qui. Amministratore e famiglia sono gli utenti
/// di Home Assistant, e li' si decidono: un secondo posto dove dire chi
/// amministra sarebbe un secondo posto che prima o poi dice il contrario del
/// primo. Da qui si fa quello che Home Assistant non sa fare:
///   * **invitare un ospite** con un QR che scade — da quattro ore a una
///     settimana — dietro a un utente che non amministra, con antifurto,
///     serrature e telecamere chiusi finche' l'invito non li apre;
///   * **togliere un invito**, e chi e' entrato con lui esce subito;
///   * **staccare un telefono**, quello perso o quello di chi non abita piu'
///     qui.
///
/// Il QR si inquadra **sotto il Wi-Fi di casa**: il codice dell'ospite lo
/// conosce il ponte e non il centralino, ed e' giusto cosi' — un ospite si
/// invita quando e' in casa.
library;

import 'dart:async';

import 'package:flutter/material.dart';

import '../casa/collegamento.dart';
import '../casa/le_persone.dart';
import '../casa/segnalazioni.dart' show spiegaLErrore;
import '../parole.dart';
import '../ponte/errori.dart';
import '../ponte/filo.dart';
import '../vestito/pezzi.dart';
import '../vestito/quanto_e_largo.dart';

/// Quanto e' larga la colonna su uno schermo grande: come gli Aggiornamenti.
const double _quantoLarga = 760;

class SchermataDellePersone extends StatefulWidget {
  const SchermataDellePersone({
    super.key,
    required this.collegamento,
    this.visibile = true,
    this.adesso,
  });

  final Collegamento collegamento;

  /// Se questa sezione e' quella che si guarda: l'elenco si chiede quando lo
  /// diventa.
  final bool visibile;

  /// L'ora, per le prove.
  final DateTime Function()? adesso;

  @override
  State<SchermataDellePersone> createState() => _SchermataDellePersoneState();
}

class _SchermataDellePersoneState extends State<SchermataDellePersone> {
  LeCasaPersone _casa = const LeCasaPersone();
  bool _letta = false;
  bool _caricando = false;
  String? _perche;

  /// Il gesto in corso (un invito che si toglie, un telefono che si stacca):
  /// la sua riga aspetta, e le altre no.
  String? _inCorso;

  DateTime get _adesso => (widget.adesso ?? DateTime.now)();

  Filo? get _presa {
    final filo = widget.collegamento.filo;
    return filo != null && filo.dentro ? filo : null;
  }

  @override
  void initState() {
    super.initState();
    if (widget.visibile) unawaited(_carica());
  }

  @override
  void didUpdateWidget(SchermataDellePersone vecchia) {
    super.didUpdateWidget(vecchia);
    if (widget.visibile && !vecchia.visibile && !_caricando) {
      unawaited(_carica());
    }
  }

  Future<void> _carica() async {
    final filo = _presa;
    if (filo == null) {
      setState(
        () => _perche = inLingua(
          it: 'La casa non è collegata.',
          en: 'Your home isn\'t connected.',
        ),
      );
      return;
    }
    setState(() {
      _caricando = true;
      _perche = null;
    });
    try {
      final casa = await LePersone(filo).elenco();
      if (!mounted) return;
      setState(() {
        _casa = casa;
        _letta = true;
      });
    } catch (errore) {
      if (mounted) setState(() => _perche = _spiega(errore));
    } finally {
      if (mounted) setState(() => _caricando = false);
    }
  }

  Future<void> _invita() async {
    final filo = _presa;
    if (filo == null) return;
    final fatto = await showModalBottomSheet<InvitoFatto>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      builder: (_) => ModuloDellInvito(casa: _casa, persone: LePersone(filo)),
    );
    if (fatto == null || !mounted) return;
    unawaited(_carica());
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      builder: (_) => IlQrDellOspite(fatto: fatto, adesso: _adesso),
    );
  }

  Future<void> _togli(UnInvito invito) async {
    final si = await _chiedi(
      titolo: inLingua(it: 'Togliere l\'invito?', en: 'Remove the invite?'),
      testo: invito.telefoni > 0
          ? inLingua(
              it:
                  'I telefoni entrati con l\'invito «${invito.nome}» escono '
                  'subito, e il QR non vale più.',
              en:
                  'Phones that joined with the invite “${invito.nome}” are '
                  'signed out right away, and the QR code stops working.',
            )
          : inLingua(
              it: 'Il QR dell\'invito «${invito.nome}» non vale più.',
              en: 'The QR code of the invite “${invito.nome}” stops working.',
            ),
      tasto: inLingua(it: 'Togli', en: 'Remove'),
    );
    if (!si) return;
    await _gesto(invito.id, (persone) => persone.togliInvito(invito.id));
  }

  Future<void> _stacca(UnaPersona persona) async {
    final si = await _chiedi(
      titolo: inLingua(
        it: 'Staccare «${persona.nome}»?',
        en: 'Sign out “${persona.nome}”?',
      ),
      testo: inLingua(
        it:
            'Il telefono esce subito da questa casa. Per rientrare dovrà '
            'abbinarsi di nuovo.',
        en:
            'The phone leaves this home right away. To come back it will '
            'need to pair again.',
      ),
      tasto: inLingua(it: 'Stacca', en: 'Sign out'),
    );
    if (!si) return;
    await _gesto(persona.id, (persone) => persone.stacca(persona.id));
  }

  Future<void> _gesto(String chi, Future<void> Function(LePersone) fa) async {
    final filo = _presa;
    if (filo == null) return;
    setState(() => _inCorso = chi);
    try {
      await fa(LePersone(filo));
      await _carica();
    } catch (errore) {
      if (mounted) {
        ScaffoldMessenger.maybeOf(context)
            ?.showSnackBar(SnackBar(content: Text(_spiega(errore))));
      }
    } finally {
      if (mounted) setState(() => _inCorso = null);
    }
  }

  Future<bool> _chiedi({
    required String titolo,
    required String testo,
    required String tasto,
  }) async =>
      await showDialog<bool>(
        context: context,
        builder: (contesto) => AlertDialog(
          title: Text(titolo),
          content: Text(testo),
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
              child: Text(tasto),
            ),
          ],
        ),
      ) ??
      false;

  @override
  Widget build(BuildContext context) {
    if (_perche != null && !_letta) {
      return StatoVuoto(
        icona: Icons.cloud_off_rounded,
        titolo: inLingua(it: 'Non si riesce a guardare', en: 'Can\'t look'),
        sotto: _perche!,
        azione: FilledButton.icon(
          onPressed: _caricando ? null : _carica,
          icon: const Icon(Icons.refresh_rounded),
          label: Text(inLingua(it: 'Riprova', en: 'Try again')),
        ),
      );
    }
    if (!_letta) return const Center(child: CircularProgressIndicator());

    final adesso = _adesso;
    final gruppi = [
      (
        Ruolo.amministratore,
        inLingua(it: 'Amministratori', en: 'Administrators'),
      ),
      (Ruolo.famiglia, inLingua(it: 'Famiglia', en: 'Family')),
      (Ruolo.ospite, inLingua(it: 'Ospiti', en: 'Guests')),
      (Ruolo.sconosciuto, inLingua(it: 'Altri telefoni', en: 'Other phones')),
    ];
    final pieni = _casa.inviti.length >= _casa.invitiAlMassimo;
    final senzaPosti = _casa.senzaPosti;

    return RefreshIndicator(
      onRefresh: _carica,
      child: QuantoCiSta(
        quanto: _quantoLarga,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
          children: [
            _Riassunto(casa: _casa),
            if (_perche != null) ...[
              const SizedBox(height: 12),
              Text(
                _perche!,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ],
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: pieni || senzaPosti ? null : _invita,
              icon: const Icon(Icons.qr_code_2_rounded),
              label: Text(
                inLingua(it: 'Invita un ospite', en: 'Invite a guest'),
              ),
            ),
            if (senzaPosti) ...[
              const SizedBox(height: 6),
              Text(
                inLingua(
                  it:
                      'I posti per i telefoni sono finiti '
                      '(${_casa.postiMassimi} in tutto): anche gli ospiti '
                      'ne prendono uno. Stacca un telefono, o passa a '
                      'GdAHome Premium.',
                  en:
                      'There are no phone slots left '
                      '(${_casa.postiMassimi} in total): guests take one '
                      'too. Sign out a phone, or upgrade to GdAHome Premium.',
                ),
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ] else if (pieni) ...[
              const SizedBox(height: 6),
              Text(
                inLingua(
                  it:
                      'Ci sono già ${_casa.invitiAlMassimo} inviti aperti: '
                      'togline uno per farne un altro.',
                  en:
                      'There are already ${_casa.invitiAlMassimo} open '
                      'invites: remove one to make another.',
                ),
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
            if (_casa.inviti.isNotEmpty) ...[
              const SizedBox(height: 22),
              Insegna(inLingua(it: 'Inviti aperti', en: 'Open invites')),
              for (final invito in _casa.inviti) ...[
                _RigaDellInvito(
                  invito: invito,
                  adesso: adesso,
                  telefoniAlMassimo: _casa.telefoniPerInvito,
                  inCorso: _inCorso == invito.id,
                  quandoTogli: _inCorso == null ? () => _togli(invito) : null,
                ),
                const SizedBox(height: 10),
              ],
            ],
            for (final (ruolo, titolo) in gruppi)
              if (_casa.di(ruolo).isNotEmpty) ...[
                const SizedBox(height: 22),
                Insegna(titolo),
                for (final persona in _casa.di(ruolo)) ...[
                  _RigaDellaPersona(
                    persona: persona,
                    adesso: adesso,
                    inCorso: _inCorso == persona.id,
                    quandoStacca: persona.questo || _inCorso != null
                        ? null
                        : () => _stacca(persona),
                  ),
                  const SizedBox(height: 10),
                ],
              ],
            const SizedBox(height: 18),
            Text(
              inLingua(
                it:
                    'Amministratori e famiglia sono gli utenti di Home '
                    'Assistant: chi amministra lì amministra anche qui. Gli '
                    'ospiti entrano con un invito che scade, e non vedono '
                    'antifurto, serrature e telecamere se l\'invito non lo '
                    'dice.',
                en:
                    'Administrators and family are your Home Assistant '
                    'users: whoever is an admin there is an admin here. '
                    'Guests join with an invite that expires, and can\'t '
                    'see the alarm, locks and cameras unless the invite '
                    'says so.',
              ),
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Riassunto extends StatelessWidget {
  const _Riassunto({required this.casa});

  final LeCasaPersone casa;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final telefoni = casa.persone.length;
    final ospiti = casa.di(Ruolo.ospite).length;
    return Scheda(
      colore: colori.primaryContainer.withValues(alpha: 0.5),
      child: Row(
        children: [
          const Cerchietto(icona: Icons.groups_rounded, lato: 44),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  inLingua(
                    it: casa.postiMassimi != null
                        ? '$telefoni di ${casa.postiMassimi} telefoni'
                        : telefoni == 1
                        ? '1 telefono in casa'
                        : '$telefoni telefoni in casa',
                    en: casa.postiMassimi != null
                        ? '$telefoni of ${casa.postiMassimi} phones'
                        : telefoni == 1
                        ? '1 phone'
                        : '$telefoni phones',
                  ),
                  style: testi.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  ospiti == 0
                      ? inLingua(
                          it: 'Nessun ospite in questo momento',
                          en: 'No guests right now',
                        )
                      : inLingua(
                          it: ospiti == 1
                              ? '1 è di un ospite'
                              : '$ospiti sono di ospiti',
                          en: ospiti == 1
                              ? '1 belongs to a guest'
                              : '$ospiti belong to guests',
                        ),
                  style: testi.bodyMedium?.copyWith(
                    color: colori.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _RigaDellaPersona extends StatelessWidget {
  const _RigaDellaPersona({
    required this.persona,
    required this.adesso,
    required this.inCorso,
    this.quandoStacca,
  });

  final UnaPersona persona;
  final DateTime adesso;
  final bool inCorso;
  final VoidCallback? quandoStacca;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final sotto = [
      if (persona.utente.isNotEmpty)
        inLingua(it: 'utente ${persona.utente}', en: 'user ${persona.utente}'),
      if (persona.finoA != null)
        inLingua(
          it: 'fino a ${scadenzaDetta(persona.finoA!, adesso)}',
          en: 'until ${scadenzaDetta(persona.finoA!, adesso)}',
        )
      else if (persona.vistoIl != null)
        inLingua(
          it: 'visto ${vistoDetto(persona.vistoIl!, adesso)}',
          en: 'seen ${vistoDetto(persona.vistoIl!, adesso)}',
        ),
    ].join(' · ');
    return Scheda(
      padding: const EdgeInsets.fromLTRB(14, 12, 8, 12),
      child: Row(
        children: [
          Cerchietto(
            icona: _iconaDel(persona.sistema),
            lato: 40,
            fondo: _colore(persona.ruolo).withValues(alpha: 0.16),
            colore: _colore(persona.ruolo),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        persona.nome.isEmpty ? persona.modello : persona.nome,
                        overflow: TextOverflow.ellipsis,
                        style: testi.titleSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    if (persona.questo) ...[
                      const SizedBox(width: 8),
                      Bollino(
                        inLingua(it: 'Questo telefono', en: 'This phone'),
                        colore: colori.onPrimaryContainer,
                        fondo: colori.primaryContainer,
                      ),
                    ],
                  ],
                ),
                if (sotto.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    sotto,
                    style: testi.bodySmall?.copyWith(
                      color: colori.onSurfaceVariant,
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (inCorso)
            const Padding(
              padding: EdgeInsets.all(12),
              child: SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
            )
          else if (!persona.questo)
            IconButton(
              tooltip: inLingua(it: 'Stacca', en: 'Sign out'),
              onPressed: quandoStacca,
              icon: const Icon(Icons.link_off_rounded),
            ),
        ],
      ),
    );
  }

  static IconData _iconaDel(String sistema) => switch (sistema) {
    'ios' => Icons.phone_iphone_rounded,
    'android' => Icons.phone_android_rounded,
    'web' => Icons.language_rounded,
    _ => Icons.devices_other_rounded,
  };

  static Color _colore(Ruolo ruolo) => switch (ruolo) {
    Ruolo.amministratore => const Color(0xFF7C3AED),
    Ruolo.famiglia => const Color(0xFF2563EB),
    Ruolo.ospite => const Color(0xFFD97706),
    Ruolo.sconosciuto => const Color(0xFF64748B),
  };
}

class _RigaDellInvito extends StatelessWidget {
  const _RigaDellInvito({
    required this.invito,
    required this.adesso,
    required this.telefoniAlMassimo,
    required this.inCorso,
    this.quandoTogli,
  });

  final UnInvito invito;
  final DateTime adesso;
  final int telefoniAlMassimo;
  final bool inCorso;
  final VoidCallback? quandoTogli;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    return Scheda(
      padding: const EdgeInsets.fromLTRB(14, 12, 8, 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Cerchietto(
            icona: Icons.qr_code_2_rounded,
            lato: 40,
            fondo: const Color(0xFFD97706).withValues(alpha: 0.16),
            colore: const Color(0xFFD97706),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  invito.nome,
                  style: testi.titleSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  [
                    inLingua(
                      it: 'scade ${scadenzaDetta(invito.scadeIl, adesso)}',
                      en: 'expires ${scadenzaDetta(invito.scadeIl, adesso)}',
                    ),
                    inLingua(
                      it: '${invito.telefoni} di $telefoniAlMassimo telefoni',
                      en: '${invito.telefoni} of $telefoniAlMassimo phones',
                    ),
                  ].join(' · '),
                  style: testi.bodySmall?.copyWith(
                    color: colori.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final permesso in permessiDegliOspiti)
                      _Permesso(
                        permesso,
                        aperto: invito.permessi.contains(permesso),
                      ),
                  ],
                ),
              ],
            ),
          ),
          if (inCorso)
            const Padding(
              padding: EdgeInsets.all(12),
              child: SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
            )
          else
            IconButton(
              tooltip: inLingua(it: 'Togli l\'invito', en: 'Remove invite'),
              onPressed: quandoTogli,
              icon: const Icon(Icons.delete_outline_rounded),
            ),
        ],
      ),
    );
  }
}

/// Un permesso dell'invito: aperto col lucchetto aperto, chiuso col chiuso.
class _Permesso extends StatelessWidget {
  const _Permesso(this.quale, {required this.aperto});

  final String quale;
  final bool aperto;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final tinta = aperto ? const Color(0xFF16A34A) : colori.onSurfaceVariant;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: aperto
            ? const Color(0xFF16A34A).withValues(alpha: 0.12)
            : colori.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            aperto ? Icons.lock_open_rounded : Icons.lock_rounded,
            size: 13,
            color: tinta,
          ),
          const SizedBox(width: 4),
          Text(
            nomeDelPermesso(quale),
            style: Theme.of(context).textTheme.labelSmall
                ?.copyWith(color: tinta, fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }
}

/// Il modulo per invitare un ospite: chi e', per quanto, dietro a quale
/// utente, e cosa puo' aprire. Si chiude col QR appena fatto.
class ModuloDellInvito extends StatefulWidget {
  const ModuloDellInvito({
    super.key,
    required this.casa,
    required this.persone,
  });

  final LeCasaPersone casa;
  final LePersone persone;

  @override
  State<ModuloDellInvito> createState() => _ModuloDellInvitoState();
}

class _ModuloDellInvitoState extends State<ModuloDellInvito> {
  final _nome = TextEditingController();
  late int _ore = widget.casa.ore.contains(24) ? 24 : widget.casa.ore.first;
  late String? _utente = widget.casa.utenti.length == 1
      ? widget.casa.utenti.first.id
      : null;
  final _permessi = <String>{};
  bool _mandando = false;
  String? _perche;

  @override
  void initState() {
    super.initState();
    _nome.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _nome.dispose();
    super.dispose();
  }

  bool get _pronto =>
      !_mandando && _nome.text.trim().isNotEmpty && _utente != null;

  Future<void> _manda() async {
    setState(() {
      _mandando = true;
      _perche = null;
    });
    try {
      final fatto = await widget.persone.invita(
        nome: _nome.text.trim(),
        ore: _ore,
        utente: _utente!,
        permessi: _permessi,
      );
      if (mounted) Navigator.pop(context, fatto);
    } catch (errore) {
      if (mounted) {
        setState(() {
          _mandando = false;
          _perche = _spiega(errore);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final utenti = widget.casa.utenti;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: _NelFoglio(
        quanto: 560,
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          children: [
            Text(
              inLingua(it: 'Invita un ospite', en: 'Invite a guest'),
              style: testi.titleLarge?.copyWith(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Text(
              inLingua(
                it:
                    'L\'ospite inquadra il QR con l\'app GdAHome, sotto il '
                    'Wi-Fi di casa. Fino a ${widget.casa.telefoniPerInvito} '
                    'telefoni con lo stesso invito.',
                en:
                    'Your guest scans the QR code with the GdAHome app, on '
                    'your home Wi-Fi. Up to ${widget.casa.telefoniPerInvito} '
                    'phones per invite.',
              ),
              style: testi.bodyMedium?.copyWith(color: colori.onSurfaceVariant),
            ),
            const SizedBox(height: 18),
            TextField(
              controller: _nome,
              textCapitalization: TextCapitalization.words,
              maxLength: 40,
              decoration: InputDecoration(
                labelText: inLingua(it: 'Chi è', en: 'Who is it'),
                hintText: inLingua(
                  it: 'Per esempio: la baby sitter',
                  en: 'For example: the babysitter',
                ),
                border: const OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 8),
            Insegna(inLingua(it: 'Per quanto', en: 'For how long')),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final ore in widget.casa.ore)
                  ChoiceChip(
                    label: Text(durataDetta(ore)),
                    selected: _ore == ore,
                    onSelected: (_) => setState(() => _ore = ore),
                  ),
              ],
            ),
            const SizedBox(height: 18),
            Insegna(inLingua(it: 'Con quale utente', en: 'With which user')),
            if (utenti.isEmpty)
              Scheda(
                colore: colori.errorContainer.withValues(alpha: 0.5),
                child: Text(
                  inLingua(
                    it:
                        'Serve un utente di Home Assistant che non amministra '
                        'la casa: l\'ospite vede e comanda quello che vede e '
                        'comanda lui. Crealo in Home Assistant (Impostazioni '
                        '› Persone, per esempio «Ospite»), poi torna qui.',
                    en:
                        'You need a Home Assistant user who isn\'t an '
                        'administrator: the guest sees and controls what that '
                        'user does. Create one in Home Assistant (Settings › '
                        'People, for example “Guest”), then come back.',
                  ),
                  style: testi.bodyMedium,
                ),
              )
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final uno in utenti)
                    ChoiceChip(
                      label: Text(uno.nome),
                      selected: _utente == uno.id,
                      onSelected: (_) => setState(() => _utente = uno.id),
                    ),
                ],
              ),
            const SizedBox(height: 18),
            Insegna(inLingua(it: 'Cosa può aprire', en: 'What they can open')),
            for (final permesso in permessiDegliOspiti)
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(nomeDelPermesso(permesso)),
                subtitle: Text(_spiegaIlPermesso(permesso)),
                value: _permessi.contains(permesso),
                onChanged: (acceso) => setState(
                  () => acceso
                      ? _permessi.add(permesso)
                      : _permessi.remove(permesso),
                ),
              ),
            if (_perche != null) ...[
              const SizedBox(height: 8),
              Text(_perche!, style: TextStyle(color: colori.error)),
            ],
            const SizedBox(height: 18),
            FilledButton.icon(
              onPressed: _pronto ? _manda : null,
              icon: _mandando
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.qr_code_2_rounded),
              label: Text(inLingua(it: 'Crea il QR', en: 'Create QR code')),
            ),
          ],
        ),
      ),
    );
  }

  static String _spiegaIlPermesso(String quale) => switch (quale) {
    'antifurto' => inLingua(
      it: 'Vedere, inserire e disinserire l\'antifurto',
      en: 'See, arm and disarm the alarm',
    ),
    'serrature' => inLingua(
      it: 'Aprire e chiudere le serrature',
      en: 'Lock and unlock the locks',
    ),
    'telecamere' => inLingua(
      it: 'Guardare le telecamere',
      en: 'Watch the cameras',
    ),
    _ => '',
  };
}

/// Il QR appena fatto, grande, da far inquadrare.
class IlQrDellOspite extends StatelessWidget {
  const IlQrDellOspite({super.key, required this.fatto, required this.adesso});

  final InvitoFatto fatto;
  final DateTime adesso;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final invito = fatto.invito;
    return _NelFoglio(
      quanto: 520,
      child: ListView(
        shrinkWrap: true,
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 28),
        children: [
          Text(
            inLingua(
              it: 'Invito per ${invito.nome}',
              en: 'Invite for ${invito.nome}',
            ),
            textAlign: TextAlign.center,
            style: testi.titleLarge?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 4),
          Text(
            inLingua(
              it: 'Vale fino a ${scadenzaDetta(invito.scadeIl, adesso)}',
              en: 'Valid until ${scadenzaDetta(invito.scadeIl, adesso)}',
            ),
            textAlign: TextAlign.center,
            style: testi.bodyMedium?.copyWith(color: colori.onSurfaceVariant),
          ),
          const SizedBox(height: 18),
          Center(
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                /* Il QR resta nero su bianco anche col tema scuro: e' quello
                 * che le fotocamere leggono meglio. */
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: colori.outlineVariant),
              ),
              child: fatto.qr.isEmpty
                  ? const SizedBox(width: 240, height: 240)
                  : Image.memory(
                      fatto.qr,
                      width: 240,
                      height: 240,
                      filterQuality: FilterQuality.none,
                      gaplessPlayback: true,
                    ),
            ),
          ),
          const SizedBox(height: 18),
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final permesso in permessiDegliOspiti)
                _Permesso(permesso, aperto: invito.permessi.contains(permesso)),
            ],
          ),
          const SizedBox(height: 18),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.wifi_rounded, size: 20, color: colori.primary),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  inLingua(
                    it:
                        'L\'ospite apre GdAHome, sceglie «Aggiungi casa» e '
                        'inquadra il QR, collegato al Wi-Fi di casa. Quando '
                        'l\'invito scade il suo telefono esce da solo.',
                    en:
                        'Your guest opens GdAHome, taps “Add home” and scans '
                        'the QR code while on your home Wi-Fi. When the '
                        'invite expires their phone is signed out on its own.',
                  ),
                  style: testi.bodyMedium,
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: () => Navigator.pop(context),
            child: Text(inLingua(it: 'Fatto', en: 'Done')),
          ),
        ],
      ),
    );
  }
}

/// Il nome di un permesso, nella lingua di chi guarda.
String nomeDelPermesso(String quale) => switch (quale) {
  'antifurto' => inLingua(it: 'Antifurto', en: 'Alarm'),
  'serrature' => inLingua(it: 'Serrature', en: 'Locks'),
  'telecamere' => inLingua(it: 'Telecamere', en: 'Cameras'),
  _ => quale,
};

/// Quanto dura un invito, detto: «4 ore», «1 giorno», «3 giorni», «7 giorni».
String durataDetta(int ore) {
  if (ore % 24 != 0) {
    return inLingua(
      it: ore == 1 ? '1 ora' : '$ore ore',
      en: ore == 1 ? '1 hour' : '$ore hours',
    );
  }
  final giorni = ore ~/ 24;
  return inLingua(
    it: giorni == 1 ? '1 giorno' : '$giorni giorni',
    en: giorni == 1 ? '1 day' : '$giorni days',
  );
}

const _mesi = [
  ('gen', 'Jan'), ('feb', 'Feb'), ('mar', 'Mar'), ('apr', 'Apr'), //
  ('mag', 'May'), ('giu', 'Jun'), ('lug', 'Jul'), ('ago', 'Aug'),
  ('set', 'Sep'), ('ott', 'Oct'), ('nov', 'Nov'), ('dic', 'Dec'),
];

/// Una scadenza, detta come si dice: «oggi alle 21:30», «domani alle 9:05»,
/// «12 dic alle 18:00».
String scadenzaDetta(DateTime quando, DateTime adesso) {
  final locale = quando.toLocal();
  final ora = '${locale.hour}:${locale.minute.toString().padLeft(2, '0')}';
  final giorno = DateTime(locale.year, locale.month, locale.day);
  final oggi = DateTime(adesso.year, adesso.month, adesso.day);
  final fra = giorno.difference(oggi).inDays;
  if (fra == 0) return inLingua(it: 'oggi alle $ora', en: 'today at $ora');
  if (fra == 1) return inLingua(it: 'domani alle $ora', en: 'tomorrow at $ora');
  final (it, en) = _mesi[locale.month - 1];
  return inLingua(
    it: '${locale.day} $it alle $ora',
    en: '$en ${locale.day} at $ora',
  );
}

/// L'ultima volta che un telefono si e' visto: «adesso», «5 min fa», «3 h
/// fa», «ieri», «12 dic».
String vistoDetto(DateTime quando, DateTime adesso) {
  final passato = adesso.difference(quando);
  if (passato.inMinutes < 2) return inLingua(it: 'adesso', en: 'just now');
  if (passato.inHours < 1) {
    return inLingua(
      it: '${passato.inMinutes} min fa',
      en: '${passato.inMinutes} min ago',
    );
  }
  if (passato.inHours < 24) {
    return inLingua(
      it: '${passato.inHours} h fa',
      en: '${passato.inHours} h ago',
    );
  }
  if (passato.inHours < 48) return inLingua(it: 'ieri', en: 'yesterday');
  final locale = quando.toLocal();
  final (it, en) = _mesi[locale.month - 1];
  return inLingua(it: '${locale.day} $it', en: '$en ${locale.day}');
}

/// Un no del ponte, detto per chi lo legge.
String _spiega(Object errore) {
  if (errore is ComandoRifiutato) {
    switch (errore.codice) {
      case 'unauthorized':
        return inLingua(
          it: 'Solo chi amministra la casa può gestire persone e permessi.',
          en: 'Only home administrators can manage people and permissions.',
        );
      case 'troppi_inviti':
        return inLingua(
          it: 'Ci sono già troppi inviti aperti: togline uno.',
          en: 'There are too many open invites: remove one.',
        );
      case 'utente_amministratore':
        return inLingua(
          it: 'Per un ospite scegli un utente che non amministra la casa.',
          en: 'For a guest, pick a user who isn\'t an administrator.',
        );
      case 'utente_sconosciuto':
        return inLingua(
          it: 'Scegli un utente di Home Assistant per l\'ospite.',
          en: 'Pick a Home Assistant user for the guest.',
        );
      case 'posti_finiti':
        return inLingua(
          it:
              'Non ci sono posti per altri telefoni: anche gli ospiti ne '
              'prendono uno.',
          en: 'No phone slots left: guests take one too.',
        );
      case 'e_questo':
        return inLingua(
          it: 'Questo telefono non si stacca da sé: usane un altro.',
          en: 'This phone can\'t sign itself out: use another one.',
        );
      case 'non_trovato':
        return inLingua(it: 'Non c\'è più.', en: 'It\'s no longer there.');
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
