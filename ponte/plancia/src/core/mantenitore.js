/* Il mantenitore di carica della batteria, su una presa comandata.
 *
 * «Ho una presa smart dove ho collegato il mantenitore di carica della
 * batteria: quindi on/off e potenza.» Una moto ferma d'inverno, o un'auto che
 * si usa poco, sta attaccata a un mantenitore; la presa dice se e' accesa e
 * quanti watt passano. Da quei due numeri si capisce cosa sta facendo, senza
 * che il mantenitore debba parlare:
 *
 *   spenta            → «Spento»
 *   accesa, tanti W   → sta ricaricando la batteria
 *   accesa, pochi W   → la batteria e' carica e la tiene in tensione
 *   accesa, quasi 0 W → non assorbe: batteria scollegata, o lui in pausa
 *
 * Le soglie sono larghe di proposito. Un mantenitore da moto ricarica fra
 * dieci e sessanta watt, in mantenimento ne prende uno o due, e a vuoto resta
 * sotto il watt: fra «ricarica» e «mantiene» c'e' un fosso di quasi dieci
 * volte, e la soglia ci sta in mezzo. Resta una stima, e la pagina lo dice.
 *
 * Solo funzioni pure: si prova senza pagina.
 */

/** Le due caselle del mantenitore, veicolo per veicolo. */
export const CASELLE_DEL_MANTENITORE = Object.freeze([
  Object.freeze({
    ref: "dm.ev_mantenitore",
    it: "Mantenitore di carica: presa (acceso/spento)",
    en: "Battery maintainer: plug (on/off)",
  }),
  Object.freeze({
    ref: "dm.ev_mantenitore_potenza",
    it: "Mantenitore di carica: potenza (W)",
    en: "Battery maintainer: power (W)",
  }),
]);

export const RIFERIMENTI_DEL_MANTENITORE = Object.freeze(
  CASELLE_DEL_MANTENITORE.map((voce) => voce.ref),
);

/** Sopra questi watt sta ricaricando. */
export const WATT_DI_RICARICA = 6;
/** Sotto questi watt non assorbe niente. */
export const WATT_A_VUOTO = 0.8;

const pulito = (valore) => String(valore ?? "").trim();

/** Lo stato della presa: `true` accesa, `false` spenta, `null` non si sa. */
export function presaAccesa(stato) {
  const v = pulito(stato).toLowerCase();
  if (["on", "true", "1", "acceso", "accesa"].includes(v)) return true;
  if (["off", "false", "0", "spento", "spenta"].includes(v)) return false;
  return null;
}

/** La potenza in watt, qualunque unita' dichiari il sensore. */
export function wattDelMantenitore(valore, unita = "") {
  if (valore === null || valore === undefined || pulito(valore) === "") return null;
  const n = Number(String(valore).replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const u = pulito(unita).toLowerCase();
  if (u === "kw") return n * 1000;
  if (u === "mw") return n / 1000;
  return n;
}

/**
 * Cosa sta facendo il mantenitore.
 *
 * @returns {"" | "spento" | "carica" | "mantiene" | "vuoto" | "acceso"}
 *   vuoto (stringa vuota) quando non c'e' niente da dire: nessuna presa e
 *   nessuna potenza. «acceso» quando la presa e' accesa ma la potenza non si
 *   conosce: si dice quello che si sa.
 */
export function cosaFaIlMantenitore({ acceso = null, watt = null } = {}) {
  if (acceso === false) return "spento";
  const haWatt = typeof watt === "number" && Number.isFinite(watt);
  if (acceso === null && !haWatt) return "";
  if (!haWatt) return "acceso";
  /* Senza presa, la potenza parla da sola: zero watt e' «spento». */
  if (acceso === null && watt < WATT_A_VUOTO) return "spento";
  if (watt >= WATT_DI_RICARICA) return "carica";
  if (watt >= WATT_A_VUOTO) return "mantiene";
  return "vuoto";
}
