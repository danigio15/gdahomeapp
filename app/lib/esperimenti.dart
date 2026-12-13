/// Gli esperimenti: cose scritte e provate, ma spente di serie finche' non si
/// sono misurate su un apparecchio vero.
///
/// Una modifica che dovrebbe alleggerire il pannello a muro non diventa di
/// serie perche' sembra giusta: prima la si misura su un pannello, prima e
/// dopo, con l'analisi dell'add-on. Fino ad allora sta qui dietro un nome, e
/// si accende costruendo l'app con quel nome:
///
///     flutter build apk -t lib/main_muro.dart --dart-define=ESPERIMENTI=stati-condivisi
///
/// Piu' nomi si separano con la virgola. Senza, l'app fa quello che ha sempre
/// fatto.
///
/// Niente Flutter qui dentro: lo guardano anche il filo e il servitore.
library;

const _detti = String.fromEnvironment('ESPERIMENTI');

final Set<String> _accesi = {
  for (final uno in _detti.split(','))
    if (uno.trim().isNotEmpty) uno.trim(),
};

/// Una sottoscrizione sola per tipo di evento, per tutte le prese della
/// pagina: vedi `plancia/cucitura.dart`, «Le sottoscrizioni in comune».
const statiCondivisi = 'stati-condivisi';

/// Il contrario di un esperimento: sul pannello a muro le buste che arrivano
/// si aprono nell'aiutante (`Busta.sogliaAltrovePerAprire`, acceso da
/// `main_muro.dart`), e questo nome lo spegne — si torna ad aprirle sul filo
/// principale come prima, per confrontare.
const busteQui = 'buste-qui';

/// Un altro contrario: sul pannello a muro la pagina parte dalla plancia
/// ricordata sul disco, mentre il filo con la casa si apre
/// (`plancia/memoria_della_plancia.dart`, acceso da `main_muro.dart`). Questo
/// nome lo spegne — si torna ad aspettare il filo e a chiedere alla casa dove
/// sta la plancia prima di cominciare, per confrontare.
const planciaDalFilo = 'plancia-dal-filo';

/// Se l'esperimento [nome] e' acceso in questa costruzione dell'app.
bool esperimentoAcceso(String nome) => _accesi.contains(nome);

/// Accende o spegne un esperimento a mano. Serve alle prove, che girano con
/// la costruzione di sempre: l'app lo decide quando la si costruisce.
void accendiLEsperimento(String nome, {bool acceso = true}) {
  if (acceso) {
    _accesi.add(nome);
  } else {
    _accesi.remove(nome);
  }
}
