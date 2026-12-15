/* Le voci termiche della parte Caldo: la caldaia, il termocamino, l'aspiratore
 * della canna fumaria… quelle che chi configura scrive in `cd_termico_caldo`.
 *
 * Le disegnano due posti: il popup «Clima» della Home, sotto la griglia delle
 * stanze, e la pagina Clima del pannello a muro con le azioni rapide («uguale
 * a come esce dal popup clima»). La regola di quali voci ci sono e' una sola,
 * e sta qui: il pannello a muro non carica la sezione del popup.
 */

/** La chiave della configurazione con le voci. */
export const CHIAVE_DELLE_VOCI_TERMICHE = "cd_termico_caldo";

/* Le tre voci che il guscio teneva cablate: si seminano SOLO se la loro
 * entita' esiste davvero in questa casa — la caldaia come switch diretto, le
 * altre due dietro i vecchi slot opachi. */
export const VOCI_TERMICHE_STORICHE = Object.freeze([
  Object.freeze({ name: "Caldaia", entity: "switch.caldaia", icon: "🔥", diretta: true }),
  Object.freeze({ name: "Pompa termocamino", entity: "dm.core_053", icon: "♨️", diretta: false }),
  Object.freeze({
    name: "Aspiratore canna fumaria",
    entity: "dm.core_047",
    icon: "💨",
    diretta: false,
  }),
]);

/* La voce caldaia si riconosce dal nome, in piu' lingue: caldaia/scaldabagno
 * (calda…), boiler, chaudiere, Kessel, caldera, furnace, ketel, kotel. Un
 * ruolo esplicito sulla riga sarebbe piu' pulito, ma cambierebbe la forma di
 * cd_termico_caldo: per ora la rete si allarga. Sta qui perche' la stessa
 * regola serve alla casa, che la pagina non ce l'ha: lo storico del clima
 * deve mettere da parte la stessa caldaia che il report poi cerca. */
export const NOME_DI_CALDAIA = /calda|boiler|chaudi|kessel|calder|furnace|ketel|kotel/i;

const pulito = (valore) => String(valore ?? "").trim();

/** Una voce, ripulita: senza nome o senza un'entita' vera non c'e'. */
export function vocePulita(voce) {
  const name = pulito(voce?.name);
  const entity = pulito(voce?.entity);
  if (!name || !entity.includes(".")) return null;
  return { name, entity, icon: pulito(voce?.icon) || "🔥" };
}

/* La semina e' per le plance che avevano il guscio con le tre caselle fisse:
 * plance col clima configurato. Dal campo: «con plancia nuova completamente
 * resettata prende ancora dati da altra plancia» — una plancia vuota, in una
 * casa che ha davvero `switch.caldaia`, si trovava la Caldaia nel popup e la
 * pillola «Caldaia accesa» in Home senza aver scritto niente. Senza unita'
 * del clima non si semina: la caldaia la si aggiunge dalla scheda Clima. */
export const seminaLeVociStoriche = (unitaDelClima) =>
  Array.isArray(unitaDelClima) && unitaDelClima.length > 0;

/** La lista delle voci, pura: dalla config se scritta, altrimenti la semina
 * storica per chi ha quelle entita' davvero (e il clima configurato: vedi
 * `seminaLeVociStoriche`). `config === null` = mai scritta; `[]` = svuotata
 * apposta, e resta vuota. */
export function vociTermiche(config, states = {}, overrides = {}, { semina = true } = {}) {
  if (Array.isArray(config)) return config.map(vocePulita).filter(Boolean);
  if (!semina) return [];
  return VOCI_TERMICHE_STORICHE.filter((voce) =>
    voce.diretta ? Boolean(states?.[voce.entity]) : Boolean(pulito(overrides?.[voce.entity])),
  ).map((voce) => ({ name: voce.name, entity: voce.entity, icon: voce.icon }));
}

/* L'entita' vera dietro una voce: i riferimenti degli slot storici
 * (`dm.core_053`) stanno nelle sostituzioni della plancia, come li risolve il
 * guscio (`resolveEntity`). */
const risolta = (entity, overrides) => pulito(overrides?.[entity]) || pulito(entity);

/**
 * Le voci come le porta la fonte del pannello a muro, che degli stati non sa
 * niente: le entita' gia' risolte, e la caldaia storica (`switch.caldaia`)
 * col segno `seCe` — si mostra solo se Home Assistant la conosce, e lo dice
 * `vociTermicheVive` sul pannello.
 */
export function vociTermicheDellaFonte(config, overrides = {}, { semina = true } = {}) {
  const mappa = overrides && typeof overrides === "object" ? overrides : {};
  if (Array.isArray(config))
    return config
      .map(vocePulita)
      .filter(Boolean)
      .map((voce) => ({ ...voce, entity: risolta(voce.entity, mappa) }));
  if (!semina) return [];
  return VOCI_TERMICHE_STORICHE.flatMap((voce) => {
    if (voce.diretta)
      return [{ name: voce.name, entity: voce.entity, icon: voce.icon, seCe: true }];
    const vera = pulito(mappa[voce.entity]);
    return vera ? [{ name: voce.name, entity: vera, icon: voce.icon }] : [];
  });
}

/** Le voci della fonte che ci sono davvero, con gli stati di adesso. */
export function vociTermicheVive(voci, states = {}) {
  return (Array.isArray(voci) ? voci : [])
    .map((voce) => {
      const pulita = vocePulita(voce);
      return pulita && (voce.seCe !== true || states?.[pulita.entity]) ? pulita : null;
    })
    .filter(Boolean);
}

/** Si accende e si spegne col tocco: un interruttore, un aiutante, una luce
 * (e gli slot opachi storici, dietro cui c'e' uno switch). */
export function voceTermicaCommutabile(entity) {
  return ["switch", "input_boolean", "light", "dm"].includes(pulito(entity).split(".")[0]);
}

/**
 * Com'e' una riga adesso: `acceso`, `noto` (Home Assistant sa dire com'e'),
 * e `quando`, il `last_changed` da cui e' accesa.
 */
export function rigaTermica(voce, states = {}) {
  const stato = states?.[pulito(voce?.entity)];
  const grezzo = pulito(stato?.state).toLowerCase();
  const acceso = grezzo === "on";
  return {
    acceso,
    noto: Boolean(grezzo) && !["unavailable", "unknown"].includes(grezzo),
    quando: acceso ? pulito(stato?.last_changed) : "",
  };
}

/** Da quanto tempo lo stato e' quello: «25 min», «2 h», «3 giorni».
 * Vuoto se la data non c'e' o non si legge. `giorni` e' la parola dei
 * giorni nella lingua di chi legge. */
export function daQuantoTempo(iso, { giorni = "giorni", adesso = Date.now() } = {}) {
  const quando = Date.parse(pulito(iso));
  if (!Number.isFinite(quando)) return "";
  const minuti = Math.floor((adesso - quando) / 60000);
  if (minuti < 0) return "";
  if (minuti < 60) return `${Math.max(minuti, 1)} min`;
  const ore = Math.floor(minuti / 60);
  if (ore < 48) return `${ore} h`;
  return `${Math.floor(ore / 24)} ${giorni}`;
}
