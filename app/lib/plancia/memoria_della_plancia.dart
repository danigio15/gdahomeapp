/// Dove sta la plancia, ricordato fra un'accensione e l'altra.
///
/// «NSPanel ci mette 56 secondi per riavviarsi.» Di quei secondi una parte e'
/// nostra, e una parte di quella era in fila senza motivo: prima il filo con
/// la casa, poi «dove sta la plancia?» chiesto sul filo, e solo dopo la pagina
/// cominciava a caricarsi — da file che sul pannello ci sono gia', dall'ultima
/// volta. Con la risposta dell'ultima volta tenuta da parte, la pagina parte
/// subito e si carica **mentre** il filo si apre.
///
/// Quello che si ricorda e' la risposta della casa a `ponte/plancia`, com'e':
/// dove stanno i file e quale plancia e' di questo pannello. Non c'e' dentro
/// niente della casa — ne' stati ne' configurazione — e non apre nessuna
/// porta: la pagina i dati li chiede sul filo, e senza filo non ne ha. Appena
/// la casa risponde vale la sua risposta, e se e' diversa — un add-on
/// aggiornato, una plancia tolta a questo pannello — la pagina cambia da se'.
library;

/// Chi tiene da parte la risposta, casa per casa.
abstract interface class MemoriaDellaPlancia {
  /// Quello che la casa [casa] ha risposto l'ultima volta, o `null`.
  Object? leggi(String casa);

  /// Si ricorda [risposta] per la casa [casa]. `null` la fa dimenticare: la
  /// casa ha detto che per questo pannello di plance non ce ne sono.
  void scrivi(String casa, Object? risposta);
}

/// La memoria di quest'app. La mette `main_muro.dart` prima di disegnare;
/// sul telefono resta vuota, e tutto va com'e' sempre andato.
MemoriaDellaPlancia? laMemoriaDellaPlancia;
