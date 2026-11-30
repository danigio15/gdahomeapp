/* La porta della console, quella da cui entra l'ingress di Home Assistant.
 *
 * Era la 8099, fissa. Finche' l'add-on stava sulla sua rete Docker andava
 * bene: la 8099 era sua e di nessun altro. Da quando gira con la rete della
 * macchina (`host_network`, per arrivare ai pannelli a muro) le porte sono
 * quelle di tutta la macchina di Home Assistant, e la 8099 puo' tenerla
 * qualcun altro — un altro add-on con la stessa rete, un servizio del
 * sistema. Dal campo, il registro di una casa:
 *
 *   [ponte] il ponte non si e' alzato, riprovo fra 30 secondi:
 *   Error: listen EADDRINUSE: address already in use 0.0.0.0:8099
 *
 * ogni mezzo minuto, per sempre: il ponte non partiva, la porta dell'app non
 * si apriva, e da fuori nessun telefono entrava piu'.
 *
 * Il Supervisor ha la risposta fatta per questo: con `ingress_port: 0` sceglie
 * lui una porta libera per l'ingress, e la dice nelle informazioni
 * dell'add-on (`/addons/self/info`, `ingress_port`). Qui la si chiede. Se il
 * Supervisor non risponde (nelle prove non c'e') si resta sulla 8099 di
 * sempre; `PONTE_PORTA_CONSOLE` (il banco) vince su tutto.
 */

export const PORTA_DI_SEMPRE = 8099;

/** Quanto si aspetta il Supervisor prima di tenere la porta di sempre. */
const PAZIENZA_MS = 5000;

const portaValida = (n) => Number.isInteger(n) && n > 0 && n < 65536;

export async function portaDellaConsole({
  scritta = process.env.PONTE_PORTA_CONSOLE,
  supervisor = process.env.PONTE_SUPERVISOR || "http://supervisor",
  segno = process.env.SUPERVISOR_TOKEN || "",
  prendi = globalThis.fetch,
  tentativi = 3,
  aspetta = (ms) => new Promise((ok) => setTimeout(ok, ms)),
} = {}) {
  const detta = Number(scritta);
  if (scritta !== undefined && scritta !== "" && portaValida(detta))
    return { porta: detta, da: "scritta" };
  if (!segno || typeof prendi !== "function") return { porta: PORTA_DI_SEMPRE, da: "di-sempre" };
  /* All'avvio della macchina il Supervisor puo' non essere ancora pronto:
   * qualche tentativo, poi la porta di sempre. */
  for (let i = 0; i < tentativi; i++) {
    try {
      const risposta = await prendi(`${supervisor}/addons/self/info`, {
        headers: { authorization: `Bearer ${segno}` },
        signal: AbortSignal.timeout(PAZIENZA_MS),
      });
      if (risposta.ok) {
        const porta = Number((await risposta.json())?.data?.ingress_port);
        if (portaValida(porta)) return { porta, da: "supervisor" };
        return { porta: PORTA_DI_SEMPRE, da: "di-sempre" };
      }
    } catch (_errore) {
      /* Si riprova. */
    }
    if (i + 1 < tentativi) await aspetta(2000);
  }
  return { porta: PORTA_DI_SEMPRE, da: "di-sempre" };
}
