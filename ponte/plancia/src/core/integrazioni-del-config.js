/* «Integrazioni», la prima pagina del Config: i conti e la ricerca.
 *
 * Il ponte (`ponte/src/collega.js`) dice cosa è collegato, cosa si può
 * collegare e chi serve ogni marca. Qui si decide come si legge: in che ordine
 * le famiglie, quante cose ha ognuna, cosa va guardato, cosa trova la ricerca.
 * I nomi non stanno qui, perché passano da `t()`: sono nella sezione
 * (`sections/integrazioni-section.js`).
 *
 * È puro: nessun DOM, nessuna rete.
 */

const pulito = (valore) => String(valore ?? "").trim();

/* Il segno di ogni famiglia, il suo colore, e la scheda del Config dove si
 * sceglie cosa mostrare una volta collegata. Le chiavi sono quelle di
 * `ponte/src/famiglie-delle-integrazioni.js`. */
const famiglia = (chiave, glifo, colore, scheda = "") =>
  Object.freeze({ chiave, glifo, colore, scheda });

export const FAMIGLIE = Object.freeze([
  famiglia("auto", "🚗", "#0ea5e9", "sez2"),
  famiglia("antifurto", "🛡️", "#ef4444", "sez4"),
  famiglia("energia", "☀️", "#f59e0b", "sez1"),
  famiglia("ricarica", "🔌", "#10b981", "sez2"),
  famiglia("contatori", "📈", "#6366f1", "sez1"),
  famiglia("elettrodomestici", "🧺", "#8b5cf6", "appliances"),
  famiglia("clima", "🌡️", "#f97316", "sez9"),
  famiglia("acqua", "💧", "#06b6d4", "irr"),
  famiglia("luci", "💡", "#eab308", "luci"),
  famiglia("tapparelle", "🪟", "#64748b", "tapp"),
  famiglia("porte", "🔑", "#b45309", "doors"),
  famiglia("telecamere", "📹", "#3b82f6", "sez4:telecamere"),
  famiglia("robot", "🤖", "#14b8a6", "robot"),
  famiglia("media", "🎵", "#ec4899", "media"),
  famiglia("rete", "🌐", "#0284c7", "sez6"),
  famiglia("aria", "🍃", "#22c55e", "sez7"),
  famiglia("animali", "🐾", "#a16207", "animali"),
  famiglia("persone", "👪", "#7c3aed", "people"),
  famiglia("altro", "🧩", "#475569"),
  famiglia("servizi", "☁️", "#94a3b8"),
]);

/** Quelle che stanno già sulla pagina iniziale del Config. */
export const IN_PRIMA_PAGINA = Object.freeze([
  "auto",
  "antifurto",
  "energia",
  "elettrodomestici",
  "clima",
  "luci",
  "telecamere",
]);

export const laFamiglia = (chiave) => FAMIGLIE.find((una) => una.chiave === pulito(chiave)) || null;

/* Non risponde o è in errore: va guardata. Una spenta apposta no, e nemmeno
 * una che sta partendo. */
const STORTE = new Set(["errore", "non-risponde", "non-caricata"]);
export const vaGuardata = (voce) => !voce?.disattivata && STORTE.has(pulito(voce?.stato));

/** Le integrazioni collegate, raccolte per marca: due inverter della stessa
 * marca sono una integrazione collegata due volte. */
const domini = (voci) => new Set(voci.map((v) => pulito(v.dominio)));

/**
 * I conti in cima alla pagina.
 *
 * `nostre` su `tutte` dice quanta parte della casa passa dalle integrazioni
 * scritte da GdAHome: si conta per marca, non per voce, perché tre auto
 * collegate non rendono la casa tre volte più indipendente. I servizi (il
 * meteo, il calendario) non sono cose di casa, e non contano.
 */
export function iConti(stato) {
  const voci = stato?.voci || [];
  const diCasa = voci.filter((v) => v.famiglia !== "servizi");
  const daRiparare = new Set((stato?.riparazioni || []).map((r) => r.voce).filter(Boolean));
  return {
    collegate: voci.length,
    daGuardare:
      voci.filter((v) => vaGuardata(v) && !daRiparare.has(v.id)).length +
      (stato?.riparazioni || []).length,
    trovate: (stato?.trovate || []).length,
    nostre: domini(diCasa.filter((v) => v.nostra)).size,
    tutte: domini(diCasa).size,
  };
}

/** Una famiglia con dentro quello che la riguarda. */
export function dentroLaFamiglia(stato, chiave) {
  const sua = (elenco) => (elenco || []).filter((una) => una.famiglia === chiave);
  const nostre = sua(stato?.nostre);
  const voci = sua(stato?.voci);
  return {
    voci,
    nostre,
    trovate: sua(stato?.trovate),
    riparazioni: sua(stato?.riparazioni),
    marche:
      (Number((stato?.famiglie || []).find((f) => f.chiave === chiave)?.marche) || 0) +
      nostre.reduce((somma, una) => somma + ((una.marche || []).length || 1), 0),
    daGuardare: voci.some(vaGuardata) || sua(stato?.riparazioni).length > 0,
  };
}

/** Le famiglie che hanno qualcosa: con cose collegate, o con marche. */
export const famiglieConQualcosa = (stato) =>
  FAMIGLIE.map((una) => ({ ...una, ...dentroLaFamiglia(stato, una.chiave) })).filter(
    (una) => una.voci.length || una.marche || una.nostre.length,
  );

/**
 * Cosa può fare una nostra integrazione adesso.
 *
 * - `collega`: Home Assistant l'ha caricata;
 * - `riavvia`: c'è, ma parte al prossimo riavvio;
 * - `aggiungi`: viaggia nell'add-on e in casa non c'è ancora;
 * - `prendi`: in casa c'è una copia messa da HACS, che non si carica.
 */
export function cosaFaLaNostra(una) {
  if (!una?.installata) return "aggiungi";
  if (una.serveRiavvio) return "riavvia";
  if (una.caricata) return "collega";
  return una.siPrende ? "prendi" : "riavvia";
}

/** Una parola come la si cerca: senza accenti, senza segni, minuscola. */
export const daCercare = (testo) =>
  pulito(testo)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/* Quanto una voce somiglia a quello che si cerca: 0 è lei, −1 non c'entra. */
function somiglia(nomi, cercato) {
  let meglio = -1;
  const migliora = (quanto) => {
    if (meglio < 0 || quanto < meglio) meglio = quanto;
  };
  const attaccato = cercato.replaceAll(" ", "");
  for (const nome of nomi.map(daCercare).filter(Boolean)) {
    if (nome === cercato) migliora(0);
    else if (nome.startsWith(cercato)) migliora(1);
    else if (nome.includes(` ${cercato}`)) migliora(2);
    else if (attaccato.length > 2 && nome.replaceAll(" ", "").includes(attaccato)) migliora(3);
  }
  return meglio;
}

/**
 * Le marche da mostrare: le nostre davanti, poi quelle di Home Assistant.
 *
 * Cercando una marca che abbiamo scritto noi, la nostra viene prima anche
 * quando l'altra ha lo stesso nome: è lei quella da usare.
 *
 * @param {object} stato
 * @param {{marche?: object[]}|null} catalogo
 * @param {{famiglia?: string, cerca?: string, nomi?: (chiave:string)=>string[]}} cosa
 *   `nomi` dice come si chiama una famiglia: cercando «inverter» escono le sue
 */
export function leMarche(stato, catalogo, { famiglia: chiave = "", cerca = "", nomi } = {}) {
  const cercato = daCercare(cerca);
  /* Una nostra marca che anche Home Assistant conosce ha il suo logo. */
  const conLogo = new Set((catalogo?.marche || []).map((m) => m.dominio));
  const tutte = [
    ...(stato?.nostre || []).flatMap((una) =>
      /* Una che parla una marca sola (Tecnoalarm) è la marca. */
      (una.marche?.length ? una.marche : [{ id: "", nome: una.nome, via: "" }]).map((m) => ({
        nostra: true,
        chiave: una.chiave,
        famiglia: una.famiglia,
        id: m.id,
        nome: m.nome,
        via: m.via,
        prova: m.prova,
        logo: conLogo.has(m.id || una.dominio) ? m.id || una.dominio : "",
        nomi: [m.nome],
      })),
    ),
    ...(catalogo?.marche || []).map((m) => ({
      nostra: false,
      famiglia: m.famiglia,
      dominio: m.dominio,
      logo: m.dominio,
      nome: m.nome,
      via: m.via,
      con: m.con,
      personalizzata: m.personalizzata,
      nomi: [m.nome, m.marca, m.con, m.dominio],
    })),
  ].filter((m) => !chiave || m.famiglia === chiave);
  if (!cercato) return tutte;
  return tutte
    .map((m, posto) => {
      let quanto = somiglia(m.nomi, cercato);
      if (quanto < 0 && cercato.length > 2 && somiglia(nomi?.(m.famiglia) || [], cercato) >= 0)
        quanto = 9;
      return { m, posto, quanto };
    })
    .filter((una) => una.quanto >= 0)
    .sort((a, b) => a.quanto - b.quanto || b.m.nostra - a.m.nostra || a.posto - b.posto)
    .map((una) => una.m);
}
