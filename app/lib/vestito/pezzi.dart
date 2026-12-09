/// I pezzi che tornano in tutte le schermate.
///
/// Una scheda, un'insegna, un cerchietto, un pallino, un bollino, uno stato
/// vuoto. Sono pochi e sono qui perche' due schermate che disegnano la stessa
/// cosa in due modi diversi sono la prima cosa che fa sembrare un'app
/// raffazzonata.
library;

import 'package:flutter/material.dart';

import 'tema.dart';

/// Una scheda: bianca, angoli morbidi, e un'ombra che la stacca dal fondo.
///
/// E' il [Vetro] di gdanav — `gdanav_app/lib/componenti/vetro.dart` — con gli
/// stessi due strati d'ombra e lo stesso raggio: le due app sono dello stesso
/// produttore e una scheda deve essere la stessa scheda.
///
/// L'ombra non e' un vezzo: e' quello che fa **galleggiare** la scheda sopra
/// il cielo invece di incollarcela. Senza, il bianco su un fondo chiaro non si
/// vede, e la schermata sembra un foglio a righe.
///
/// **E niente filo intorno.** Ce l'aveva, e con l'ombra piu' marcata di gdanav
/// diventava un doppio contorno: l'ombra separa gia'. Il filo resta solo dove
/// qualcuno lo chiede apposta ([bordo]), che vuol dire «questa scheda dice
/// qualcosa» — un avviso, un errore.
class Scheda extends StatelessWidget {
  const Scheda({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.quandoPremuta,
    this.colore,
    this.bordo,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? quandoPremuta;
  final Color? colore;
  final Color? bordo;

  /// L'ombra di gdanav: due strati, uno largo che stacca e uno corto che
  /// appoggia. Sta in [Colori.ombra], perche' non e' solo di questa scheda:
  /// la usano il menu, le mattonelle, tutto quello che si alza dal fondo.
  static List<BoxShadow> ombra(BuildContext context) =>
      Colori.ombra(scuro: Theme.of(context).brightness == Brightness.dark);

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final forma = BorderRadius.circular(18);
    return DecoratedBox(
      decoration: BoxDecoration(borderRadius: forma, boxShadow: ombra(context)),
      child: Material(
        color: colore ?? colori.surfaceContainerLowest,
        shape: RoundedRectangleBorder(
          borderRadius: forma,
          side: bordo == null ? BorderSide.none : BorderSide(color: bordo!),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: quandoPremuta,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
  }
}

/// Il titolo di una sezione dentro una pagina.
///
/// **Scritto com'e', non in maiuscoletto spaziato.** Era
/// `LE TUE CASE` — labelMedium, tutte maiuscole, un punto e mezzo di aria fra
/// le lettere — ed e' la cosa che faceva sembrare le due app di due
/// produttori diversi: in gdanav un titolo di sezione e' una riga normale
/// (`titleSmall`, `la_tua_auto.dart`), e in gdahome era un'etichetta da
/// pannello di controllo.
///
/// Il maiuscoletto spaziato ha anche un difetto suo, e si vedeva: una parola
/// lunga come `CONFIGURAZIONE` in maiuscolo occupa un terzo in piu' di spazio
/// e si legge un terzo piu' piano. Resta nel menu, sui titoli dei gruppi, che
/// non si leggono: si contano.
class Insegna extends StatelessWidget {
  const Insegna(this.testo, {super.key, this.azione});

  final String testo;
  final Widget? azione;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    return Padding(
      /* Quattro, che sommati ai sedici della pagina fanno i venti di gdanav:
         li' il testo rientra di venti e le carte di sedici, e il titolo si
         stacca appena da quello che intitola. */
      padding: const EdgeInsets.only(left: 4, right: 4, bottom: 10),
      child: Row(
        children: [
          Expanded(
            child: Text(
              testo,
              style: Theme.of(context).textTheme.titleSmall?.copyWith(
                color: colori.onSurface,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          if (azione != null) azione!,
        ],
      ),
    );
  }
}

/// Un'icona dentro un cerchio tenue.
class Cerchietto extends StatelessWidget {
  const Cerchietto({
    super.key,
    required this.icona,
    this.colore,
    this.fondo,
    this.lato = 40,
  });

  final IconData icona;
  final Color? colore;
  final Color? fondo;
  final double lato;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    return Container(
      width: lato,
      height: lato,
      decoration: BoxDecoration(
        color: fondo ?? colori.primaryContainer,
        shape: BoxShape.circle,
      ),
      child: Icon(
        icona,
        size: lato * 0.52,
        color: colore ?? colori.onPrimaryContainer,
      ),
    );
  }
}

/// Un pallino di stato.
class Pallino extends StatelessWidget {
  const Pallino(this.colore, {super.key, this.lato = 8});
  final Color colore;
  final double lato;

  @override
  Widget build(BuildContext context) => Container(
    width: lato,
    height: lato,
    decoration: BoxDecoration(color: colore, shape: BoxShape.circle),
  );
}

/// Un'etichetta piccola in una pillola: «presto», «aperta».
class Bollino extends StatelessWidget {
  const Bollino(this.testo, {super.key, this.colore, this.fondo});
  final String testo;
  final Color? colore;
  final Color? fondo;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: fondo ?? colori.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        testo,
        style: Theme.of(context).textTheme.labelSmall?.copyWith(
          color: colore ?? colori.onSurfaceVariant,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

/// Quando non c'e' niente da far vedere: un'icona, due righe, e magari un
/// bottone. Sta dentro una lista, cosi' il gesto di tirare giu' per riprovare
/// funziona lo stesso.
class StatoVuoto extends StatelessWidget {
  const StatoVuoto({
    super.key,
    required this.icona,
    required this.titolo,
    required this.sotto,
    this.azione,
    this.dentroUnaLista = false,
  });

  final IconData icona;
  final String titolo;
  final String sotto;
  final Widget? azione;

  /// `true` quando sta gia' dentro una lista che scorre: allora e' una
  /// colonna e basta, perche' una lista dentro una lista non scorre bene.
  final bool dentroUnaLista;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final pezzi = [
      Center(
        child: Cerchietto(
          icona: icona,
          lato: 76,
          fondo: colori.surfaceContainer,
          colore: colori.onSurfaceVariant,
        ),
      ),
      const SizedBox(height: 20),
      Text(titolo, textAlign: TextAlign.center, style: testi.titleLarge),
      const SizedBox(height: 8),
      Text(
        sotto,
        textAlign: TextAlign.center,
        style: testi.bodyMedium?.copyWith(color: colori.onSurfaceVariant),
      ),
      if (azione != null) ...[
        const SizedBox(height: 24),
        Center(child: azione!),
      ],
    ];
    const bordo = EdgeInsets.fromLTRB(32, 72, 32, 32);
    if (dentroUnaLista) {
      return Padding(
        padding: bordo,
        child: Column(mainAxisSize: MainAxisSize.min, children: pezzi),
      );
    }
    return ListView(padding: bordo, children: pezzi);
  }
}

/// La testata di una pagina: la prima scheda, quella che dice di cosa si
/// parla e, se c'e', il gesto principale della pagina.
///
/// «Fai pagine piu' belle nell'app, deve essere coerente tutto»: ogni pagina
/// se la disegnava da se', con un cerchio di 44, 48 o 52, un titolo ora
/// normale ora nerissimo, un fondo ora bianco ora tinto ora grigio, e il
/// bottone grande a volte dentro la scheda e a volte sotto. Adesso e' una
/// sola: il cerchio col colore della pagina, il titolo, due righe, e i
/// bottoni dentro, larghi quanto la scheda.
///
/// La [tinta] e' il colore di quello che la pagina racconta (verde quando
/// tutto va, ambra quando c'e' da fare, il blu di casa altrimenti): colora il
/// cerchio e lascia un velo appena accennato nell'angolo in alto, che e'
/// quello che distingue una testata da una scheda qualunque.
class Testata extends StatelessWidget {
  const Testata({
    super.key,
    required this.titolo,
    this.icona,
    this.disegno,
    this.sopra,
    this.sotto,
    this.testo,
    this.tinta,
    this.accanto,
    this.dentro,
    this.azioni = const [],
    this.nota,
    this.bordo,
    this.chiaveDelTitolo,
    this.coloreDelTitolo,
  });

  /// L'icona nel cerchio; oppure [disegno], un disegno gia' fatto (per
  /// esempio un `Oggetto`) che prende il posto del cerchio.
  final IconData? icona;
  final Widget? disegno;

  /// Una riga piccola sopra il titolo («Antifurto di casa»).
  final String? sopra;
  final String titolo;

  /// La riga sotto il titolo.
  final String? sotto;

  /// Il testo che spiega, sotto la riga del titolo.
  final String? testo;
  final Color? tinta;

  /// Qualcosa a destra del titolo: una rotella che gira, un interruttore.
  final Widget? accanto;

  /// Qualcosa fra il testo e i bottoni.
  final Widget? dentro;

  /// I bottoni della pagina, uno sotto l'altro e larghi quanto la scheda.
  final List<Widget> azioni;

  /// Una riga piccola sotto i bottoni («ti chiede il codice»).
  final String? nota;

  /// Il filo intorno: solo per un avviso, come [Scheda.bordo].
  final Color? bordo;
  final Key? chiaveDelTitolo;

  /// Il titolo colorato: solo per un allarme.
  final Color? coloreDelTitolo;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final colore = tinta ?? colori.primary;
    return Scheda(
      padding: EdgeInsets.zero,
      bordo: bordo,
      child: DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: const Alignment(0.6, 1),
            colors: [
              colore.withValues(alpha: scuro ? 0.16 : 0.09),
              colore.withValues(alpha: 0),
            ],
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(18, 18, 18, 18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  disegno ??
                      Cerchietto(
                        icona: icona ?? Icons.home_rounded,
                        lato: 48,
                        fondo: colore.withValues(alpha: scuro ? 0.24 : 0.14),
                        colore: tinta == null
                            ? colori.primary
                            : Color.lerp(
                                colore,
                                scuro ? Colors.white : Colors.black,
                                scuro ? 0.25 : 0.15,
                              ),
                      ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (sopra != null)
                          Text(
                            sopra!,
                            style: testi.bodySmall?.copyWith(
                              color: colori.onSurfaceVariant,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        Text(
                          titolo,
                          key: chiaveDelTitolo,
                          style: testi.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                            color: coloreDelTitolo,
                          ),
                        ),
                        if (sotto != null) ...[
                          const SizedBox(height: 2),
                          Text(
                            sotto!,
                            style: testi.bodyMedium?.copyWith(
                              color: colori.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (accanto != null) ...[const SizedBox(width: 8), accanto!],
                ],
              ),
              if (testo != null) ...[
                const SizedBox(height: 14),
                Text(
                  testo!,
                  style: testi.bodyMedium?.copyWith(
                    color: colori.onSurfaceVariant,
                  ),
                ),
              ],
              if (dentro != null) ...[const SizedBox(height: 14), dentro!],
              for (final (quale, azione) in azioni.indexed) ...[
                SizedBox(height: quale == 0 ? 18 : 10),
                azione,
              ],
              if (nota != null) ...[
                const SizedBox(height: 10),
                Text(
                  nota!,
                  style: testi.bodySmall?.copyWith(
                    color: colori.onSurfaceVariant,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Una riga dentro una scheda: un cerchio, il nome, una riga sotto, e a
/// destra quello che si fa (un interruttore, una freccia, un cestino).
///
/// E' la riga di tutte le liste dell'app — le persone, i backup, le
/// notifiche, le impostazioni — con le stesse misure dappertutto: il cerchio
/// di 40, il nome in grassetto leggero, la riga sotto piccola e grigia.
class RigaDiScheda extends StatelessWidget {
  const RigaDiScheda({
    super.key,
    required this.titolo,
    this.icona,
    this.disegno,
    this.tinta,
    this.accantoAlTitolo,
    this.sotto,
    this.dopo,
    this.accanto,
    this.quandoPremuta,
    this.spenta = false,
  });

  final IconData? icona;

  /// Un disegno al posto dell'icona (un `Oggetto`), dentro lo stesso cerchio.
  final Widget? disegno;

  /// Il colore del cerchio; senza, il blu di casa.
  final Color? tinta;
  final String titolo;

  /// Un bollino accanto al nome («Questo telefono», «Premium»).
  final Widget? accantoAlTitolo;
  final String? sotto;

  /// Qualcosa sotto la riga piccola: le etichette, i permessi.
  final Widget? dopo;
  final Widget? accanto;
  final VoidCallback? quandoPremuta;

  /// Una riga che oggi non si puo' toccare: si vede, ma piu' tenue.
  final bool spenta;

  @override
  Widget build(BuildContext context) {
    final colori = Theme.of(context).colorScheme;
    final testi = Theme.of(context).textTheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final nome = Text(
      titolo,
      style: testi.bodyLarge?.copyWith(fontWeight: FontWeight.w600),
    );
    final riga = Padding(
      padding: EdgeInsets.fromLTRB(14, 12, accanto == null ? 14 : 8, 12),
      child: Row(
        children: [
          if (icona != null || disegno != null) ...[
            Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: tinta == null
                    ? colori.primaryContainer
                    : tinta!.withValues(alpha: scuro ? 0.24 : 0.14),
                shape: BoxShape.circle,
              ),
              child:
                  disegno ??
                  Icon(
                    icona,
                    size: 21,
                    color: tinta == null
                        ? colori.onPrimaryContainer
                        : Color.lerp(
                            tinta,
                            scuro ? Colors.white : Colors.black,
                            scuro ? 0.25 : 0.15,
                          ),
                  ),
            ),
            const SizedBox(width: 12),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (accantoAlTitolo == null)
                  nome
                else
                  Wrap(
                    spacing: 8,
                    runSpacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [nome, accantoAlTitolo!],
                  ),
                if (sotto != null && sotto!.isNotEmpty) ...[
                  const SizedBox(height: 1),
                  Text(
                    sotto!,
                    style: testi.bodySmall?.copyWith(
                      color: colori.onSurfaceVariant,
                    ),
                  ),
                ],
                if (dopo != null) ...[const SizedBox(height: 6), dopo!],
              ],
            ),
          ),
          if (accanto != null) ...[const SizedBox(width: 6), accanto!],
        ],
      ),
    );
    return Opacity(
      opacity: spenta ? 0.5 : 1,
      child: quandoPremuta == null || spenta
          ? riga
          : InkWell(onTap: quandoPremuta, child: riga),
    );
  }
}

/// Il filo fra due [RigaDiScheda] nella stessa scheda: parte dove comincia
/// il testo, non dal bordo, come in tutte le liste dell'app.
class FiloFraLeRighe extends StatelessWidget {
  const FiloFraLeRighe({super.key});

  @override
  Widget build(BuildContext context) =>
      const Divider(height: 1, indent: 66, endIndent: 14);
}

/// Le righe di un gruppo in una scheda sola, col filo fra l'una e l'altra:
/// le liste dell'app sono tutte cosi', non una scheda per riga.
class SchedaDiRighe extends StatelessWidget {
  const SchedaDiRighe(this.righe, {super.key});

  final List<Widget> righe;

  @override
  Widget build(BuildContext context) => Scheda(
    padding: EdgeInsets.zero,
    child: Column(
      children: [
        for (final (quale, riga) in righe.indexed) ...[
          if (quale > 0) const FiloFraLeRighe(),
          riga,
        ],
      ],
    ),
  );
}
