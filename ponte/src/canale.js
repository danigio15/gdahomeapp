/* Un telefono che arriva dal centralino, vestito da presa.
 *
 * Il ponte sa accogliere una presa: gli si da' una cosa che sappia `manda`,
 * `ping` e `chiudi`, e che chiami `onMessaggio` e `onChiusa`. Non gli importa
 * se sotto c'e' un socket vero o un canale multiplato dentro il filo del
 * centralino.
 *
 * Questa e' la seconda cosa. Percio' `ponte.js` non cambia di una riga: il
 * telefono che entra dalla porta di casa e quello che arriva dal centralino
 * sono, per lui, la stessa cosa.
 */

export class Canale {
  constructor(numero, chiamata) {
    this.numero = numero;
    this.chiamata = chiamata;
    this.viva = true;
    this.onMessaggio = () => {};
    this.onChiusa = () => {};
    /* Resta per chi lo assegna — la presa cifrata lo fa con tutte le prese —
     * ma un canale non lo chiama mai: vedi `ping`. */
    this.onPong = () => {};
  }

  manda(testo) {
    if (!this.viva) return false;
    return this.chiamata.mandaSulCanale(this.numero, testo);
  }

  /* Un canale non ha un battito suo, e un colpetto qui **non risponde
   * niente**: il telefono dall'altra parte del centralino non lo riceve, e un
   * pong inventato qui non direbbe niente di lui.
   *
   * Prima si rispondeva subito di si', «sono ancora qui», pensando che il
   * telefono non avesse altro modo di farsi sentire. Ce l'ha: l'app manda il
   * suo `ping` di Home Assistant ogni mezzo minuto (`app/lib/ponte/filo.dart`,
   * il battito), e quello arriva come un messaggio qualunque, e un messaggio
   * sposta avanti l'ultimo segno di vita (`ponte.js`). Il pong finto invece
   * lo spostava avanti **sempre**: un telefono morto dietro il centralino —
   * la rete che sparisce senza che il centralino se ne accorga, l'app uccisa
   * dal sistema — restava «collegato adesso» nella console per minuti, finche'
   * non lo diceva il centralino, mentre il telefono vero stava cercando la
   * casa. Adesso vale come in casa: novanta secondi senza un messaggio, e il
   * collegamento si chiude. */
  ping() {}

  chiudi(_codice, _motivo) {
    if (!this.viva) return;
    this.viva = false;
    this.chiamata.chiudiIlCanale(this.numero);
    this._avvisa();
  }

  /* Chiamata dalla chiamata quando e' il centralino a dire che il telefono se
   * n'e' andato, o quando cade il filo. */
  finita() {
    if (!this.viva) return;
    this.viva = false;
    this._avvisa();
  }

  _avvisa() {
    try {
      this.onChiusa();
    } catch (_errore) {
      /* Idem. */
    }
  }
}
