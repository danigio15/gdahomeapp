/* Le stanze del robot: sceglierle, e mandarlo a pulire solo quelle (#620).
 *
 * «Sul mio robot Dreame con alcune card configurate ho la possibilita' di
 * cliccare sulla mappa, scegliere una stanza, la modalita' e inviare il
 * comando se aspirare o lavare.»
 *
 * Le stanze le pubblica gia' l'integrazione, negli attributi:
 *
 *  - la MAPPA (la `camera` di Dreame, o quella dell'estrattore delle mappe
 *    Xiaomi/Roborock) porta `rooms`: per ogni stanza il numero, il nome e il
 *    rettangolo in cui sta, nelle coordinate del robot; accanto,
 *    `calibration_points`: tre punti che dicono dove cade sull'immagine un
 *    punto del robot. Con quelli un tocco sull'immagine diventa una stanza;
 *  - il ROBOT (Dreame) porta `rooms` per mappa: `{ "Piano terra": [{ id,
 *    name, icon }] }`, con `selected_map` a dire quale e' quella di adesso.
 *
 * E il comando dipende da chi l'ha fatto: Dreame ha il suo servizio
 * (`dreame_vacuum.vacuum_clean_segment`), Xiaomi e Roborock il comando
 * `app_segment_clean` di `vacuum.send_command`.
 *
 * Qui non c'e' DOM e non c'e' Home Assistant: entrano gli attributi, escono
 * le stanze, il comando, e la stanza sotto un dito.
 */

const pulito = (valore) => String(valore ?? "").trim();

const numero = (valore) => {
  const letto = Number(valore);
  return Number.isFinite(letto) ? letto : null;
};

/* Il numero di una stanza, come lo scrive chi la pubblica. */
function idDellaStanza(voce, chiave) {
  for (const candidato of [voce?.id, voce?.room_id, voce?.segment_id, voce?.segment, chiave]) {
    const letto = numero(candidato);
    if (letto !== null && Number.isInteger(letto) && letto >= 0) return letto;
  }
  return null;
}

/* Il rettangolo, nelle coordinate del robot, quando c'e'. */
function rettangolo(voce) {
  const [x0, y0, x1, y1] = [voce?.x0, voce?.y0, voce?.x1, voce?.y1].map(numero);
  if ([x0, y0, x1, y1].some((v) => v === null)) return null;
  return { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) };
}

/* Il centro, nelle coordinate del robot: quello dichiarato, o quello del
 * rettangolo. */
function centro(voce, area) {
  const x = numero(voce?.x);
  const y = numero(voce?.y);
  if (x !== null && y !== null) return { x, y };
  if (area) return { x: (area.x0 + area.x1) / 2, y: (area.y0 + area.y1) / 2 };
  return null;
}

/* Un elenco di stanze da un attributo `rooms` qualunque forma abbia:
 * oggetto per numero, elenco, o — sul robot Dreame — oggetto per mappa. */
function leggiLeStanze(grezze, mappaScelta = "") {
  if (!grezze || typeof grezze !== "object") return [];
  let voci = [];
  if (Array.isArray(grezze)) voci = grezze.map((voce) => [null, voce]);
  else {
    const valori = Object.values(grezze);
    /* Oggetto per mappa: i valori sono elenchi. Si prende la mappa di adesso,
     * altrimenti la prima. */
    if (valori.length && valori.every((valore) => Array.isArray(valore))) {
      const nome = pulito(mappaScelta);
      const scelta = nome && Array.isArray(grezze[nome]) ? grezze[nome] : valori[0];
      voci = scelta.map((voce) => [null, voce]);
    } else voci = Object.entries(grezze);
  }
  const stanze = [];
  const viste = new Set();
  for (const [chiave, voce] of voci) {
    if (!voce || typeof voce !== "object") continue;
    const id = idDellaStanza(voce, chiave);
    if (id === null || viste.has(id)) continue;
    viste.add(id);
    const area = rettangolo(voce);
    stanze.push({
      id,
      nome: pulito(voce.name) || pulito(voce.nome) || `#${id}`,
      icona: pulito(voce.icon),
      area,
      centro: centro(voce, area),
    });
  }
  return stanze;
}

/** I tre punti che legano il robot all'immagine, se ci sono e sono buoni. */
export function taraturaDellaMappa(attributiMappa) {
  const punti = attributiMappa?.calibration_points;
  if (!Array.isArray(punti) || punti.length < 3) return null;
  const letti = punti.slice(0, 3).map((punto) => ({
    vx: numero(punto?.vacuum?.x),
    vy: numero(punto?.vacuum?.y),
    mx: numero(punto?.map?.x),
    my: numero(punto?.map?.y),
  }));
  if (letti.some((p) => [p.vx, p.vy, p.mx, p.my].some((v) => v === null))) return null;
  return letti;
}

/**
 * Le stanze di un robot: prima quelle della mappa — che sanno anche dove
 * stanno — poi quelle del robot. Ognuna con `id`, `nome`, `icona`, e quando
 * la mappa lo dice `area` e `centro` nelle coordinate del robot.
 */
export function stanzeDelRobot(attributiRobot = {}, attributiMappa = {}) {
  const dallaMappa = leggiLeStanze(attributiMappa?.rooms);
  if (dallaMappa.length) {
    /* I nomi del robot, se li ha, vincono: sono quelli scelti nell'app. */
    const delRobot = leggiLeStanze(attributiRobot?.rooms, attributiRobot?.selected_map);
    const nomi = new Map(delRobot.map((stanza) => [stanza.id, stanza]));
    return dallaMappa.map((stanza) => {
      const suo = nomi.get(stanza.id);
      return suo
        ? {
            ...stanza,
            nome: suo.nome.startsWith("#") ? stanza.nome : suo.nome,
            icona: suo.icona || stanza.icona,
          }
        : stanza;
    });
  }
  return leggiLeStanze(attributiRobot?.rooms, attributiRobot?.selected_map);
}

/* Chi l'ha fatto: Dreame si riconosce dagli attributi che solo la sua
 * integrazione pubblica sul robot. */
const SEGNI_DREAME = [
  "cleaning_mode",
  "suction_level",
  "mop_pad_humidity",
  "self_clean",
  "cleangenius",
];

export function dialettoDelRobot(attributiRobot = {}) {
  const chiavi = Object.keys(attributiRobot || {});
  if (SEGNI_DREAME.some((segno) => chiavi.includes(segno))) return "dreame";
  /* Le stanze per mappa, sul robot, le pubblica solo Dreame. */
  const stanze = attributiRobot?.rooms;
  if (stanze && typeof stanze === "object" && !Array.isArray(stanze)) {
    const valori = Object.values(stanze);
    if (valori.length && valori.every((valore) => Array.isArray(valore))) return "dreame";
  }
  return "miio";
}

/** Quante volte ripassare: da una a tre, come nelle app dei robot. */
export const RIPASSATE = Object.freeze([1, 2, 3]);

/**
 * Il comando per pulire quelle stanze, o `null` se non c'e' niente da pulire.
 */
export function comandoDelleStanze(entity, ids, { dialetto = "miio", ripassate = 1 } = {}) {
  const robot = pulito(entity);
  const stanze = [...new Set((Array.isArray(ids) ? ids : []).map(numero))].filter(
    (id) => id !== null && Number.isInteger(id) && id >= 0,
  );
  if (!robot.startsWith("vacuum.") || !stanze.length) return null;
  const volte = RIPASSATE.includes(Number(ripassate)) ? Number(ripassate) : 1;
  if (dialetto === "dreame")
    return {
      domain: "dreame_vacuum",
      service: "vacuum_clean_segment",
      data: { entity_id: robot, segments: stanze, repeats: volte },
    };
  return {
    domain: "vacuum",
    service: "send_command",
    data: {
      entity_id: robot,
      command: "app_segment_clean",
      params: [{ segments: stanze, repeat: volte }],
    },
  };
}

/* ── dal robot all'immagine, e ritorno ───────────────────────────────── */

/* La trasformazione affine che porta il robot sull'immagine, dai tre punti:
 * mx = a·vx + b·vy + c, my = d·vx + e·vy + f. */
function affine(taratura) {
  const [p1, p2, p3] = taratura;
  const det = p1.vx * (p2.vy - p3.vy) - p1.vy * (p2.vx - p3.vx) + (p2.vx * p3.vy - p3.vx * p2.vy);
  if (!det) return null;
  const risolvi = (q1, q2, q3) => ({
    a: (q1 * (p2.vy - p3.vy) - p1.vy * (q2 - q3) + (q2 * p3.vy - q3 * p2.vy)) / det,
    b: (p1.vx * (q2 - q3) - q1 * (p2.vx - p3.vx) + (p2.vx * q3 - p3.vx * q2)) / det,
    c:
      (p1.vx * (p2.vy * q3 - p3.vy * q2) -
        p1.vy * (p2.vx * q3 - p3.vx * q2) +
        q1 * (p2.vx * p3.vy - p3.vx * p2.vy)) /
      det,
  });
  return { x: risolvi(p1.mx, p2.mx, p3.mx), y: risolvi(p1.my, p2.my, p3.my) };
}

/** Un punto del robot, in pixel dell'immagine. */
export function sullImmagine(taratura, punto) {
  if (!taratura || !punto) return null;
  const t = affine(taratura);
  if (!t) return null;
  return {
    x: t.x.a * punto.x + t.x.b * punto.y + t.x.c,
    y: t.y.a * punto.x + t.y.b * punto.y + t.y.c,
  };
}

/** Un pixel dell'immagine, nelle coordinate del robot. */
export function dalLImmagine(taratura, pixel) {
  if (!taratura || !pixel) return null;
  const t = affine(taratura);
  if (!t) return null;
  const det = t.x.a * t.y.b - t.x.b * t.y.a;
  if (!det) return null;
  const dx = pixel.x - t.x.c;
  const dy = pixel.y - t.y.c;
  return { x: (dx * t.y.b - t.x.b * dy) / det, y: (t.x.a * dy - dx * t.y.a) / det };
}

/**
 * La stanza sotto un dito: il pixel dell'immagine portato nelle coordinate
 * del robot, e fra i rettangoli che lo contengono il piu' piccolo — i
 * rettangoli delle stanze si sovrappongono agli angoli, e la stanza piccola
 * dentro quella grande e' quella che uno ha toccato.
 */
export function stanzaAlPunto(stanze, taratura, pixel) {
  const punto = dalLImmagine(taratura, pixel);
  if (!punto) return null;
  let migliore = null;
  for (const stanza of Array.isArray(stanze) ? stanze : []) {
    const a = stanza?.area;
    if (!a) continue;
    if (punto.x < a.x0 || punto.x > a.x1 || punto.y < a.y0 || punto.y > a.y1) continue;
    const superficie = (a.x1 - a.x0) * (a.y1 - a.y0);
    if (!migliore || superficie < migliore.superficie) migliore = { stanza, superficie };
  }
  return migliore?.stanza || null;
}

/**
 * Dove scrivere il nome di una stanza sopra l'immagine, in percentuale del
 * riquadro: l'immagine sta `contain` dentro un riquadro che puo' avere un'altra
 * forma, e le bande vuote vanno contate.
 */
export function posizioneNelRiquadro(taratura, punto, immagine, riquadro) {
  const pixel = sullImmagine(taratura, punto);
  const iw = numero(immagine?.larghezza);
  const ih = numero(immagine?.altezza);
  const rw = numero(riquadro?.larghezza);
  const rh = numero(riquadro?.altezza);
  if (!pixel || !iw || !ih || !rw || !rh) return null;
  const scala = Math.min(rw / iw, rh / ih);
  const ox = (rw - iw * scala) / 2;
  const oy = (rh - ih * scala) / 2;
  const x = ((ox + pixel.x * scala) / rw) * 100;
  const y = ((oy + pixel.y * scala) / rh) * 100;
  if (x < 0 || x > 100 || y < 0 || y > 100) return null;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}

/** Il pixel dell'immagine sotto un tocco nel riquadro (l'inverso di sopra). */
export function pixelDalRiquadro(tocco, immagine, riquadro) {
  const iw = numero(immagine?.larghezza);
  const ih = numero(immagine?.altezza);
  const rw = numero(riquadro?.larghezza);
  const rh = numero(riquadro?.altezza);
  if (!tocco || !iw || !ih || !rw || !rh) return null;
  const scala = Math.min(rw / iw, rh / ih);
  const ox = (rw - iw * scala) / 2;
  const oy = (rh - ih * scala) / 2;
  return { x: (tocco.x - ox) / scala, y: (tocco.y - oy) / scala };
}

/* La modalita' di pulizia, se l'integrazione la pubblica: una tendina con
 * dentro «sweeping» e «mopping» (Dreame). Prima fra i comandi del robot —
 * quelli scelti per lui —, poi col nome che Dreame le da'. */
const MODALITA = /^(sweeping|mopping|sweeping_and_mopping|mopping_after_sweeping)$/;

function eLaTendinaDellaModalita(stato) {
  const opzioni = Array.isArray(stato?.attributes?.options)
    ? stato.attributes.options.map(pulito)
    : [];
  return opzioni.filter((opzione) => MODALITA.test(opzione)).length >= 2 ? opzioni : null;
}

export function tendinaDellaModalita(entity, states = {}, comandi = []) {
  const nome = pulito(entity).split(".")[1];
  const candidati = [
    ...(Array.isArray(comandi) ? comandi : []).map((voce) => pulito(voce?.entity ?? voce)),
    ...(nome ? [`select.${nome}_cleaning_mode`] : []),
  ].filter((id) => id.startsWith("select."));
  for (const id of candidati) {
    const opzioni = eLaTendinaDellaModalita(states?.[id]);
    if (opzioni) return { entity: id, scelta: pulito(states[id].state), opzioni };
  }
  return null;
}
