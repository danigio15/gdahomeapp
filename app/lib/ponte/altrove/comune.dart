/// Quello che e' uguale di qua e di la': sul telefono, dove il lavoro va
/// nell'aiutante (`isolato.dart`), e nel browser, dove si fa qui
/// (`qui.dart`).
///
/// Sta in un file suo perche' chi usa [altrove] — il filo, le buste — deve
/// poter riconoscere un aiutante caduto **senza sapere** quale delle due
/// strade si e' presa quando si e' costruita l'app: l'import condizionale
/// sceglie un file o l'altro, e quello che sta qui c'e' in tutti e due.
library;

/// Quanto puo' durare un lavoro fatto altrove, prima di dire che l'aiutante
/// si e' piantato.
///
/// Il lavoro piu' grosso che gli si chiede e' un `get_states` da qualche
/// megabyte, o un file della plancia: su un telefono lento, un paio di
/// secondi. Mezzo minuto e' dieci volte tanto, e se non basta non e' il
/// lavoro che e' lungo — e' l'aiutante che non risponde piu'. Nel browser
/// non serve: li' il lavoro si fa qui, e non ha nessuno da aspettare.
///
/// Si cambia solo nelle prove, che non aspettano mezzo minuto.
Duration quantoPuoDurareUnLavoroAltrove = const Duration(seconds: 30);

/// Quanto si aspetta che l'aiutante si svegli, cioe' che l'isolato nasca e
/// dica dove mandargli il lavoro. Di solito sono millesimi; dieci secondi
/// vogliono dire che non nascera'.
Duration quantoPuoMetterciASvegliarsi = const Duration(seconds: 10);

/// L'aiutante e' caduto — morto, piantato, mai nato — mentre aveva in mano
/// un lavoro: non e' il lavoro che e' andato storto, e' chi lo stava facendo.
///
/// Chi l'aveva chiesto puo' rifarlo qui, sul filo principale: piu' lento,
/// ma va. E' diverso da `LavoroAndatoStorto`, che e' il lavoro stesso che ha
/// sollevato, e rifarlo qui solleverebbe uguale.
class AiutanteCaduto implements Exception {
  const AiutanteCaduto(this.spiegazione);
  final String spiegazione;
  @override
  String toString() => spiegazione;
}
