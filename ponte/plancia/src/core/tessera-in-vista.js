/* Dove sta una tessera rispetto allo schermo.
 *
 * «Cerca di migliorare il discorso CPU.» Il muro delle telecamere chiedeva un
 * fotogramma ogni quattro secondi per OGNI telecamera, anche per quelle che
 * stanno sotto, fuori dallo schermo: su un telefono un muro da nove ne mostra
 * tre, e le altre sei facevano lavorare Home Assistant — che ogni fotogramma
 * lo tira fuori dal flusso della telecamera — per immagini che nessuno
 * guardava. Due terzi del lavoro, buttati.
 *
 * Qui c'e' solo la geometria, provabile senza un browser: il rettangolo della
 * tessera, la misura della finestra, e la risposta.
 *
 *   · «nascosta»: non occupa spazio — il riquadro delle telecamere e' stato
 *     tolto dalla Sicurezza, o la pagina non e' disegnata. Non la vede nessuno;
 *   · «fuori»: c'e', ma sopra o sotto lo schermo;
 *   · «dentro»: si vede, anche solo per un pezzo.
 *
 * Il margine tiene «dentro» la tessera che sta per entrare: chi scorre piano
 * la trova gia' aggiornata.
 */

export const MARGINE_IN_VISTA = 80;

export function doveStaLaTessera(rettangolo, finestra = {}, margine = MARGINE_IN_VISTA) {
  const numero = (valore) => (Number.isFinite(Number(valore)) ? Number(valore) : 0);
  if (!rettangolo) return "dentro";
  const largo = numero(rettangolo.width);
  const alto = numero(rettangolo.height);
  if (largo <= 0 && alto <= 0) return "nascosta";
  const altezza = numero(finestra.alto);
  const larghezza = numero(finestra.largo);
  /* Una finestra senza misure — una prova, un guscio che non le dice — non
   * nasconde niente a nessuno. */
  if (altezza <= 0 || larghezza <= 0) return "dentro";
  const bordo = Math.max(0, numero(margine));
  const sopra = numero(rettangolo.top) + alto < -bordo;
  const sotto = numero(rettangolo.top) > altezza + bordo;
  const aSinistra = numero(rettangolo.left) + largo < -bordo;
  const aDestra = numero(rettangolo.left) > larghezza + bordo;
  return sopra || sotto || aSinistra || aDestra ? "fuori" : "dentro";
}

/**
 * Se a questa tessera va chiesto un fotogramma adesso.
 *
 * Quella che si vede, sempre. Quella fuori schermo solo finche' non ne ha mai
 * avuto uno: il primo fotogramma lo prendono tutte, cosi' scorrendo non si
 * trova mai una tessera vuota. Quella nascosta, mai.
 */
export function vaChiestoIlFotogramma(dove, haGiaUnFotogramma) {
  if (dove === "nascosta") return false;
  if (dove === "dentro") return true;
  return !haGiaUnFotogramma;
}
