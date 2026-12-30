// «App non si collega: per farla sbloccare devo fare arresto forzato.»
//
// La pagina che il riquadro mostra quando la plancia non arriva era un
// vicolo cieco: un titolo, una riga, e nient'altro — a filo tornato restava
// li' finche' non si chiudeva l'app. Qui si prova che, quando e' la casa a
// non rispondere, la pagina ha il suo tasto e riprova da sola; e che un no
// vero resta fermo.
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/plancia/il_no.dart';

void main() {
  group('la pagina del no', () {
    test('se la casa non risponde ha il tasto e riprova da sola', () {
      final pagina = paginaDelNo(
        titolo: 'La casa non ha risposto',
        sotto: 'Home Assistant non ha risposto in tempo',
        riprova: 'Riprova',
      );
      expect(
        pagina,
        contains('<button type="button" id="riprova">Riprova</button>'),
      );
      /* Da sola, dopo tre secondi la prima volta e mai oltre mezzo minuto. */
      expect(primaRiprova, const Duration(seconds: 3));
      expect(riprovaAlPiu, const Duration(seconds: 30));
      expect(pagina, contains('Math.min(30000, 3000 * Math.pow(2'));
      expect(pagina, contains('location.reload()'));
      /* Subito, quando l'app dice che il filo c'e' (lo stesso segnale della
       * plancia) o il telefono ritrova la rete. */
      expect(pagina, contains('addEventListener("gdahome:filo", riprova)'));
      expect(pagina, contains('addEventListener("online", riprova)'));
    });

    test('un no detto dalla casa resta fermo: niente tasto, niente giri', () {
      final pagina = paginaDelNo(
        titolo: 'Non hai plance associate alla tua utenza',
        sotto: 'Chiedi a chi amministra la casa.',
      );
      expect(pagina, isNot(contains('<button')));
      expect(pagina, isNot(contains('<script')));
      expect(pagina, isNot(contains('location.reload')));
    });

    test('quello che arriva da fuori si scrive come testo, tasto compreso', () {
      final pagina = paginaDelNo(
        titolo: '<b>titolo</b>',
        sotto: 'a & b "c"',
        riprova: '<i>Riprova</i>',
      );
      expect(pagina, contains('&lt;b&gt;titolo&lt;/b&gt;'));
      expect(pagina, contains('a &amp; b &quot;c&quot;'));
      expect(
        pagina,
        contains('id="riprova">&lt;i&gt;Riprova&lt;/i&gt;</button>'),
      );
      expect(pagina, isNot(contains('<i>Riprova</i>')));
    });
  });
}
