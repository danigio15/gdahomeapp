/// Il polso dell'app: quanta roba passa, contata mentre passa.
///
/// «Il pannello a muro tiene il processore occupato anche quando sullo schermo
/// non succede niente.» Il tempo dei lavori pesanti c'e' gia' (`lavori.dart`),
/// e quanto disegna Flutter pure (`schermate/misure.dart`). Mancava il conto
/// di quello che a schermo fermo continua ad arrivare: quante buste dalla
/// casa, quanti messaggi girati alla pagina, quante volte l'app e la pagina
/// si parlano. Sono numeri che salgono e basta — dall'avvio, mai azzerati — e
/// chi li legge due volte a distanza ne fa una velocita': cosi' un prima e un
/// dopo si confrontano sullo stesso pannello.
///
/// Sul pannello a muro finiscono nel registro di Android una volta al minuto
/// (`muro/polso_del_muro.dart`), e l'analisi dell'add-on li legge da li'.
///
/// Sono campi e non una mappa: si contano a ogni messaggio, sul filo che
/// disegna lo schermo, e un numero che sale non deve costare una ricerca.
/// Niente Flutter qui dentro: contano anche il filo e il servitore.
library;

class Polso {
  Polso._();

  /// Uno solo per tutta l'app.
  static final Polso io = Polso._();

  final Stopwatch _da = Stopwatch()..start();

  /// Le buste arrivate dalla casa: i messaggi veri sul WebSocket, prima di
  /// aprirle. E' quello che il Wi-Fi porta.
  int busteDallaCasa = 0;

  /// I caratteri di quelle buste, cosi' come viaggiano: cifrati, e compressi
  /// se la casa comprime.
  int caratteriDallaCasa = 0;

  /// I messaggi di Home Assistant dentro le buste (un mucchio ne porta piu'
  /// d'uno), e i loro byte una volta aperti.
  int messaggiDallaCasa = 0;
  int byteDallaCasa = 0;

  /// I messaggi mandati alla casa.
  int messaggiAllaCasa = 0;

  /// Quello che il servitore scrive nelle prese della pagina: ogni messaggio
  /// della casa che la plancia ha chiesto, girato a lei.
  int messaggiAllaPagina = 0;
  int byteAllaPagina = 0;

  /// I messaggi che la pagina manda sulle sue prese.
  int messaggiDallaPagina = 0;

  /// Le prese (WebSocket) che la pagina ha aperto verso il servitore: una
  /// che si riapre di continuo si vede qui.
  int preseDellaPagina = 0;

  /// Le richieste HTTP servite alla pagina: file, immagini, chiamate.
  int richiesteDellaPagina = 0;

  /// Gli script che l'app esegue dentro la pagina (`runJavaScript`).
  int scriptNellaPagina = 0;

  /// Le parole che la pagina dice all'app sui suoi canali.
  int paroleDallaPagina = 0;

  /// Le letture dei sensori del tablet arrivate da Android.
  int lettureDeiSensori = 0;

  /// I secondi da quando l'app e' partita: l'orologio di questi conti.
  int get secondi => _da.elapsedMilliseconds ~/ 1000;

  /// I conti di adesso, coi nomi corti con cui viaggiano nel registro. `t` e'
  /// il secondo a cui sono stati letti: due letture fanno una velocita'.
  Map<String, int> get conti => {
    't': secondi,
    'buste': busteDallaCasa,
    'car': caratteriDallaCasa,
    'msg': messaggiDallaCasa,
    'byte': byteDallaCasa,
    'su': messaggiAllaCasa,
    'pag': messaggiAllaPagina,
    'pag_byte': byteAllaPagina,
    'pag_su': messaggiDallaPagina,
    'prese': preseDellaPagina,
    'http': richiesteDellaPagina,
    'script': scriptNellaPagina,
    'parole': paroleDallaPagina,
    'sensori': lettureDeiSensori,
  };

  /// Da capo: per le prove, che girano nello stesso processo.
  void azzera() {
    _da
      ..reset()
      ..start();
    busteDallaCasa = 0;
    caratteriDallaCasa = 0;
    messaggiDallaCasa = 0;
    byteDallaCasa = 0;
    messaggiAllaCasa = 0;
    messaggiAllaPagina = 0;
    byteAllaPagina = 0;
    messaggiDallaPagina = 0;
    preseDellaPagina = 0;
    richiesteDellaPagina = 0;
    scriptNellaPagina = 0;
    paroleDallaPagina = 0;
    lettureDeiSensori = 0;
  }
}
