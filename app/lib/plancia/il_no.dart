/// La pagina che il riquadro mostra quando la plancia non arriva.
///
/// Prima era una riga di testo semplice — `text/plain`, e dentro un riquadro a
/// tutto schermo diventava una scritta a monospazio incollata in cima, sotto
/// l'orologio del telefono, che non si leggeva. Una pagina che dice una cosa
/// spiacevole deve almeno lasciarsi leggere.
///
/// Non e' la schermata dell'app: quella c'e' e viene prima (vedi
/// `schermate/plancia_vera.dart`). Questa e' la rete sotto, e si vede in un
/// caso solo — un'app di ieri con un add-on di oggi — che e' esattamente il
/// caso in cui nessuno puo' fare niente per renderla piu' bella.
///
/// «App non si collega: per farla sbloccare devo fare arresto forzato.» Si
/// vede anche in un altro caso: la casa non ha risposto in tempo alla domanda
/// della plancia (il filo era appena tornato, il telefono usciva dalla tasca),
/// e questa pagina restava li' per sempre — ferma, senza un tasto, mentre il
/// filo dopo un attimo era di nuovo su. Con [riprova] la pagina non e' piu'
/// un vicolo cieco: ha il suo tasto, riprova da sola (dopo tre secondi, poi
/// sempre piu' di rado, fino a mezzo minuto), e appena l'app le dice che il
/// filo c'e' (`gdahome:filo`, lo stesso segnale che riceve la plancia) si
/// ricarica subito. Un no vero — «non hai plance» — resta fermo: riprovare
/// non cambierebbe la risposta.
library;

/// Il fondo e i colori sono quelli della plancia: chi la guarda non deve
/// avere l'impressione di essere finito in un'altra applicazione.
String paginaDelNo({
  required String titolo,
  required String sotto,
  double dallAlto = 0,
  String? riprova,
}) {
  final aria = dallAlto > 0 ? dallAlto.round() : 24;
  final tasto = riprova == null
      ? ''
      : '''
    <button type="button" id="riprova">${_alSicuro(riprova)}</button>''';
  final daSola = riprova == null ? '' : _riprovaDaSola;
  return '''<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${_alSicuro(titolo)}</title>
<style>
  html, body { margin: 0; height: 100%; }
  body {
    background: #101418;
    color: #dfe6ec;
    font: 16px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: ${aria}px 24px 24px;
    box-sizing: border-box;
    -webkit-text-size-adjust: 100%;
  }
  .foglio { max-width: 30rem; text-align: center; }
  .segno {
    width: 44px; height: 44px; margin: 0 auto 18px;
    border-radius: 14px; background: #1b2128;
    display: flex; align-items: center; justify-content: center;
  }
  .segno svg { width: 22px; height: 22px; stroke: #8fa3b4; fill: none; stroke-width: 1.8; }
  h1 { margin: 0 0 10px; font-size: 20px; font-weight: 600; letter-spacing: -0.01em; }
  p { margin: 0; color: #9fb0be; }
  button {
    margin-top: 22px; min-height: 48px; padding: 0 26px; border: 0;
    border-radius: 14px; background: #2b6cb0; color: #fff;
    font: inherit; font-weight: 600;
  }
  button:active { opacity: .8; }
</style>
</head>
<body>
  <div class="foglio">
    <div class="segno">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="10" width="16" height="10" rx="2.5" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </svg>
    </div>
    <h1>${_alSicuro(titolo)}</h1>
    <p>${_alSicuro(sotto)}</p>$tasto
  </div>$daSola
</body>
</html>
''';
}

/// Quanto aspetta la pagina prima di riprovare da sola: il primo giro, e il
/// tetto a cui si ferma raddoppiando.
const primaRiprova = Duration(seconds: 3);
const riprovaAlPiu = Duration(seconds: 30);

/* I giri fatti stanno nella memoria della scheda (`sessionStorage`): una
 * ricarica riparte da una pagina nuova, e senza quel conto aspetterebbe
 * sempre tre secondi. Quando la plancia arriva il conto resta li', ma la
 * plancia non lo legge, e la prossima volta che serve e' vecchio di un bel
 * po': oltre i dieci minuti si riparte da capo. */
final _riprovaDaSola =
    '''

  <script>
  (function () {
    var CHIAVE = "gdahome:riprove", giri = 0, partita = false;
    try {
      var v = JSON.parse(sessionStorage.getItem(CHIAVE) || "null");
      if (v && Date.now() - v.quando < 600000) giri = v.giri || 0;
    } catch (e) {}
    function riprova() {
      if (partita) return;
      partita = true;
      try {
        sessionStorage.setItem(CHIAVE, JSON.stringify({ giri: giri + 1, quando: Date.now() }));
      } catch (e) {}
      location.reload();
    }
    var fra = Math.min(${riprovaAlPiu.inMilliseconds}, ${primaRiprova.inMilliseconds} * Math.pow(2, Math.min(giri, 6)));
    setTimeout(riprova, fra);
    window.addEventListener("gdahome:filo", riprova);
    window.addEventListener("online", riprova);
    document.getElementById("riprova").addEventListener("click", function () {
      giri = 0;
      riprova();
    });
  })();
  </script>''';

/// Il titolo e la spiegazione arrivano da fuori — il secondo lo scrive il
/// ponte — e in una pagina si scrivono come testo, non come pezzi di pagina.
String _alSicuro(String detto) => detto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
