/// La pagina «Antifurto»: le centrali della casa, com'e' messa ognuna, i tasti
/// per inserire e disinserire, e l'ultima volta che la casa ha fatto qualcosa
/// da sola (`casa/l_antifurto.dart`).
///
/// Ci si arriva da `gdahome://antifurto`: la piastrella delle impostazioni
/// rapide di Android, la scorciatoia sull'icona, il comando «Antifurto»
/// dell'iPhone (Siri, Centro di Controllo, tasto Azione). Inserire e
/// disinserire chiedono prima il volto, l'impronta o il codice del telefono;
/// il codice della centrale, se lo vuole, si scrive qui.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../casa/collegamento.dart';
import '../casa/entita.dart';
import '../casa/l_antifurto.dart';
import '../casa/la_guardia.dart';
import '../parole.dart';
import '../vestito/pezzi.dart';

/// Quello che la pagina chiede alla casa. Sta dietro un'interfaccia per le
/// prove e le fotografie: una casa vera non serve per vedere i tasti.
abstract interface class LaCasaDellAntifurto {
  /// Le entita' di adesso (si guardano solo le centrali); `null` se la casa
  /// non e' aperta.
  List<Entita>? entita();

  /// Quando qualcosa cambia.
  Stream<void> get cambiamenti;

  /// Chiama il servizio sulla centrale.
  Future<void> comanda(String servizio, String id, Map<String, dynamic>? dati);

  /// La risposta di `ponte/modi-della-casa/stato`, o `null`.
  Future<Object?> lUltimaVolta();
}

/// Quella vera, sul filo dell'app.
class LaCasaDelCollegamento implements LaCasaDellAntifurto {
  LaCasaDelCollegamento(this.collegamento) {
    unawaited(collegamento.serveLaCasa());
  }

  final Collegamento collegamento;

  @override
  List<Entita>? entita() =>
      collegamento.stato?.delDominio('alarm_control_panel');

  @override
  Stream<void> get cambiamenti => collegamento.cambiamenti;

  @override
  Future<void> comanda(
    String servizio,
    String id,
    Map<String, dynamic>? dati,
  ) async {
    final stato = collegamento.stato;
    if (stato == null) {
      throw StateError(
        inLingua(it: 'La casa non risponde', en: 'The home isn\'t answering'),
      );
    }
    await stato.comanda(servizio, id, con: dati);
  }

  @override
  Future<Object?> lUltimaVolta() async {
    final filo = collegamento.filo;
    if (filo == null) return null;
    try {
      return await filo.risultato({'type': 'ponte/modi-della-casa/stato'});
    } catch (_) {
      /* Un ponte di prima non lo sa: il riquadro non c'e'. */
      return null;
    }
  }
}

class SchermataDellAntifurto extends StatefulWidget {
  const SchermataDellAntifurto({
    super.key,
    required this.casa,
    this.guardia,
    this.adesso,
  });

  final LaCasaDellAntifurto casa;

  /// Chi chiede il volto o l'impronta; senza, quella dei tasti
  /// ([guardiaDeiTasti]).
  final LaGuardia? guardia;

  /// L'ora di adesso: per le prove.
  final DateTime? adesso;

  @override
  State<SchermataDellAntifurto> createState() => _StatoDellAntifurto();
}

class _StatoDellAntifurto extends State<SchermataDellAntifurto> {
  StreamSubscription<void>? _ascolto;
  LUltimaVoltaDellaCasa? _ultima;

  /// La centrale con un comando in corso.
  String? _inCorso;

  @override
  void initState() {
    super.initState();
    _ascolto = widget.casa.cambiamenti.listen((_) {
      if (mounted) setState(() {});
    });
    unawaited(_leggiLUltimaVolta());
  }

  Future<void> _leggiLUltimaVolta() async {
    final detto = await widget.casa.lUltimaVolta();
    if (!mounted) return;
    setState(() => _ultima = LUltimaVoltaDellaCasa.leggi(detto));
  }

  @override
  void dispose() {
    unawaited(_ascolto?.cancel());
    super.dispose();
  }

  Future<void> _premi(
    CentraleDellAntifurto centrale,
    TastoDellAntifurto tasto,
  ) async {
    if (_inCorso != null) return;
    final messaggero = ScaffoldMessenger.maybeOf(context);
    final guardia = widget.guardia ?? guardiaDeiTasti;
    if (!await passaLaGuardia(guardia, perche: tasto.perche)) return;
    if (!mounted) return;
    String? codice;
    if (tasto.codice) {
      codice = await showDialog<String>(
        context: context,
        builder: (_) => _IlCodice(tasto: tasto, centrale: centrale),
      );
      if (codice == null || !mounted) return;
    }
    setState(() => _inCorso = centrale.id);
    try {
      await widget.casa.comanda(
        tasto.servizio,
        centrale.id,
        tasto.dati(codice),
      );
      messaggero?.showSnackBar(
        SnackBar(
          content: Text(
            '${tasto.etichetta}: ${inLingua(it: 'mandato', en: 'sent')}',
          ),
        ),
      );
    } catch (errore) {
      messaggero?.showSnackBar(
        SnackBar(
          content: Text(
            inLingua(
              it: 'Non è andato: $errore',
              en: 'It didn\'t work: $errore',
            ),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _inCorso = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final entita = widget.casa.entita();
    final centrali = entita == null ? null : centraliDellaCasa(entita);
    final adesso = widget.adesso ?? DateTime.now();
    final ultima = _ultima;
    return Scaffold(
      appBar: AppBar(
        title: Text(inLingua(it: 'Antifurto', en: 'Alarm')),
      ),
      body: switch (centrali) {
        null => StatoVuoto(
          icona: Icons.cloud_off_rounded,
          titolo: inLingua(
            it: 'La casa non risponde',
            en: 'The home isn\'t answering',
          ),
          sotto: inLingua(
            it: 'Appena torna il collegamento, qui c\'è l\'antifurto.',
            en: 'As soon as the connection is back, the alarm is here.',
          ),
        ),
        [] => StatoVuoto(
          icona: Icons.shield_outlined,
          titolo: inLingua(
            it: 'Nessun antifurto in questa casa',
            en: 'No alarm in this home',
          ),
          sotto: inLingua(
            it:
                'Quando Home Assistant ha una centrale d\'allarme, la trovi '
                'qui.',
            en: 'When Home Assistant has an alarm panel, you\'ll find it here.',
          ),
        ),
        final lista => ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
          children: [
            for (final centrale in lista) ...[
              _LaCentrale(
                centrale: centrale,
                adesso: adesso,
                occupata: _inCorso == centrale.id,
                premi: (tasto) => _premi(centrale, tasto),
              ),
              const SizedBox(height: 14),
            ],
            if (ultima != null) ...[
              const SizedBox(height: 6),
              Insegna(
                inLingua(it: 'La casa, da sola', en: 'The home, by itself'),
              ),
              Scheda(
                key: const Key('antifurto-ultima-volta'),
                child: Row(
                  children: [
                    const Cerchietto(icona: Icons.auto_mode_rounded, lato: 40),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Text(
                        inLingua(
                          it: 'Ultima volta: ${ultima.inParole(adesso)}',
                          en: 'Last time: ${ultima.inParole(adesso)}',
                        ),
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                          height: 1.35,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      },
    );
  }
}

/// I colori di come sta: verde spento, blu inserito, ambra in passaggio,
/// rosso scattato, grigio muto.
Color coloreDellAntifurto(ComeStaLAntifurto come) => switch (come) {
  ComeStaLAntifurto.spento => const Color(0xFF16A34A),
  ComeStaLAntifurto.inserito => const Color(0xFF2563EB),
  ComeStaLAntifurto.inPassaggio => const Color(0xFFF59E0B),
  ComeStaLAntifurto.scattato => const Color(0xFFDC2626),
  ComeStaLAntifurto.muto => const Color(0xFF94A3B8),
};

class _LaCentrale extends StatelessWidget {
  const _LaCentrale({
    required this.centrale,
    required this.adesso,
    required this.occupata,
    required this.premi,
  });

  final CentraleDellAntifurto centrale;
  final DateTime adesso;
  final bool occupata;
  final void Function(TastoDellAntifurto) premi;

  @override
  Widget build(BuildContext context) {
    final testi = Theme.of(context).textTheme;
    final colori = Theme.of(context).colorScheme;
    final colore = coloreDellAntifurto(centrale.come);
    final tasti = centrale.tasti;
    final dal = centrale.dal;
    final daQuando = dal == null
        ? null
        : inLingua(
            it: 'dalle ${_ora(dal.toLocal())}',
            en: 'since ${_ora(dal.toLocal())}',
          );
    return Scheda(
      key: Key('antifurto-${centrale.id}'),
      /* Il filo solo quando e' scattato: e' un avviso, e il filo nelle
       * schede dell'app vuol dire questo. Negli altri stati lo dice gia' il
       * cerchio col suo colore, come nelle testate delle altre pagine. */
      bordo: centrale.come == ComeStaLAntifurto.scattato
          ? colore.withValues(alpha: 0.6)
          : null,
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Cerchietto(
                icona: switch (centrale.come) {
                  ComeStaLAntifurto.spento => Icons.shield_outlined,
                  ComeStaLAntifurto.scattato => Icons.warning_rounded,
                  ComeStaLAntifurto.inPassaggio => Icons.hourglass_top_rounded,
                  ComeStaLAntifurto.muto => Icons.cloud_off_rounded,
                  ComeStaLAntifurto.inserito => Icons.shield_rounded,
                },
                colore: Colors.white,
                fondo: colore,
                lato: 52,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      centrale.nome,
                      style: testi.bodyMedium?.copyWith(
                        color: colori.onSurfaceVariant,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      centrale.statoInParole,
                      key: Key('antifurto-stato-${centrale.id}'),
                      style: testi.titleLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                        color: centrale.come == ComeStaLAntifurto.scattato
                            ? colore
                            : null,
                      ),
                    ),
                    if (daQuando != null)
                      Text(
                        daQuando,
                        style: testi.bodySmall?.copyWith(
                          color: colori.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
              if (occupata)
                const SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(strokeWidth: 2.5),
                ),
            ],
          ),
          if (tasti.isNotEmpty) ...[
            const SizedBox(height: 16),
            if (tasti.length == 1)
              _IlTasto(
                tasto: tasti.single,
                colore: tasti.single.disinserisce
                    ? const Color(0xFF16A34A)
                    : const Color(0xFF2563EB),
                attivo: !occupata,
                premi: premi,
                chiave: Key('antifurto-${tasti.single.servizio}'),
              )
            else
              LayoutBuilder(
                builder: (context, spazio) {
                  final largo = (spazio.maxWidth - 10) / 2;
                  return Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    children: [
                      for (final tasto in tasti)
                        SizedBox(
                          width: largo,
                          child: _IlTasto(
                            tasto: tasto,
                            colore: const Color(0xFF2563EB),
                            attivo: !occupata,
                            premi: premi,
                            chiave: Key('antifurto-${tasto.servizio}'),
                          ),
                        ),
                    ],
                  );
                },
              ),
            if (tasti.any((tasto) => tasto.codice))
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text(
                  inLingua(
                    it:
                        'Dopo il volto o l\'impronta, ti chiede il codice '
                        'della centrale.',
                    en:
                        'After your face or fingerprint, it asks for the '
                        'alarm code.',
                  ),
                  style: testi.bodySmall?.copyWith(
                    color: colori.onSurfaceVariant,
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

String _ora(DateTime quando) =>
    '${quando.hour.toString().padLeft(2, '0')}:'
    '${quando.minute.toString().padLeft(2, '0')}';

class _IlTasto extends StatelessWidget {
  const _IlTasto({
    required this.tasto,
    required this.colore,
    required this.attivo,
    required this.premi,
    required this.chiave,
  });

  final TastoDellAntifurto tasto;
  final Color colore;
  final bool attivo;
  final void Function(TastoDellAntifurto) premi;
  final Key chiave;

  @override
  Widget build(BuildContext context) => FilledButton.icon(
    key: chiave,
    style: FilledButton.styleFrom(
      backgroundColor: colore,
      foregroundColor: Colors.white,
      minimumSize: const Size.fromHeight(52),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      /* Dal tema: un TextStyle scritto da capo perde il carattere dell'app. */
      textStyle: Theme.of(context).textTheme.titleMedium
          ?.copyWith(fontWeight: FontWeight.w800),
    ),
    onPressed: attivo ? () => premi(tasto) : null,
    icon: Icon(
      tasto.disinserisce ? Icons.lock_open_rounded : Icons.lock_rounded,
      size: 20,
    ),
    label: Text(tasto.etichetta),
  );
}

/// Il codice della centrale: si scrive, non si vede, e non resta da nessuna
/// parte.
class _IlCodice extends StatefulWidget {
  const _IlCodice({required this.tasto, required this.centrale});

  final TastoDellAntifurto tasto;
  final CentraleDellAntifurto centrale;

  @override
  State<_IlCodice> createState() => _StatoDelCodice();
}

class _StatoDelCodice extends State<_IlCodice> {
  final _scritto = TextEditingController();

  @override
  void dispose() {
    _scritto.dispose();
    super.dispose();
  }

  void _fatto() {
    final codice = _scritto.text.trim();
    if (codice.isEmpty) return;
    Navigator.of(context).pop(codice);
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(
      inLingua(it: 'Il codice dell\'antifurto', en: 'The alarm code'),
    ),
    content: TextField(
      key: const Key('antifurto-codice'),
      controller: _scritto,
      autofocus: true,
      obscureText: true,
      keyboardType: TextInputType.number,
      inputFormatters: [FilteringTextInputFormatter.deny(RegExp(r'\s'))],
      onSubmitted: (_) => _fatto(),
      decoration: InputDecoration(
        hintText: widget.centrale.nome,
        prefixIcon: const Icon(Icons.dialpad_rounded),
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.of(context).pop(),
        child: Text(inLingua(it: 'Annulla', en: 'Cancel')),
      ),
      FilledButton(
        key: const Key('antifurto-codice-ok'),
        onPressed: _fatto,
        child: Text(widget.tasto.etichetta),
      ),
    ],
  );
}
