/* Il motore del radar: da un punto sulla terra alle tessere da mettere in fila.
 *
 * «Veniva chiesto di inserire coordinate oppure il comune: pensa a un motore
 * per poter scegliere il posto e il radar funziona.»
 *
 * Un radar a tessere e' una mappa come le altre — Web Mercator, la proiezione
 * che usano tutte — e la domanda vera e' sempre la stessa: dato un punto e
 * quanti chilometri intorno si vogliono vedere, quale livello di zoom serve e
 * quali quadratini vanno scaricati e dove vanno messi. E' aritmetica, si
 * scrive una volta e si prova senza rete: e' per questo che sta qui e non
 * dentro chi disegna.
 *
 * Questo modulo non sa niente di radar, di piogge e di servizi: sa dove
 * cascano i quadratini. L'indirizzo da cui si prendono e' un modello di
 * stringa che gli passa chi disegna, e cambiarlo non tocca una riga di questa
 * matematica — che e' il motivo per cui il servizio si puo' scegliere invece
 * di essere cablato.
 */

/* Il lato di un quadratino, nella convenzione che usano tutti i servizi di
 * tessere: 256 pixel. Chi ne serve da 512 lo dice, e il conto lo segue. */
export const LATO_TESSERA = 256;

/* Quanti metri sta un pixel all'equatore, a zoom zero. E' la circonferenza
 * della terra divisa per i 256 pixel del primo quadratino. */
const METRI_PER_PIXEL_ZERO = 156543.03392804097;

/* Lo zoom oltre il quale un radar non ha piu' niente da dire: le mappe di
 * pioggia hanno una griglia di un chilometro scarso, e ingrandire oltre mostra
 * quadrati sfocati invece di dettaglio. Sotto il tre si vede mezzo mondo, e a
 * quel punto non e' piu' «la zona prescelta». */
export const ZOOM_MINIMO = 3;
export const ZOOM_MASSIMO = 12;

/* Vuoto non e' zero.
 *
 * `Number("")` fa zero, e zero e' una latitudine buonissima: quella
 * dell'equatore. Una casella lasciata vuota diventava cosi' un punto
 * nell'oceano al largo dell'Africa, e il radar ci andava davvero — con la
 * faccia di uno che ha fatto quello che gli era stato chiesto. */
const numero = (valore) => {
  if (valore === null || valore === undefined || String(valore).trim() === "") return null;
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
};

const stringa = (valore) => String(valore ?? "").trim();

/** Una latitudine valida, o `null`. Web Mercator si ferma a 85,05°. */
export function latitudine(valore) {
  const n = numero(valore);
  return n === null || n < -85.05112878 || n > 85.05112878 ? null : n;
}

/** Una longitudine valida, o `null`. */
export function longitudine(valore) {
  const n = numero(valore);
  return n === null || n < -180 || n > 180 ? null : n;
}

/** Il quadratino che contiene un punto, con la sua parte decimale. */
export function tesseraDelPunto(lat, lon, zoom) {
  const scala = 2 ** zoom;
  const radianti = (lat * Math.PI) / 180;
  const x = ((lon + 180) / 360) * scala;
  const y = ((1 - Math.log(Math.tan(radianti) + 1 / Math.cos(radianti)) / Math.PI) / 2) * scala;
  return { x, y };
}

/** Il punto in cima a sinistra di un quadratino. */
export function puntoDellaTessera(x, y, zoom) {
  const scala = 2 ** zoom;
  const lon = (x / scala) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scala;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lon };
}

/** Quanti metri copre un pixel, a questa latitudine e a questo zoom. */
export function metriPerPixel(lat, zoom) {
  return (METRI_PER_PIXEL_ZERO * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
}

/**
 * Lo zoom che fa entrare un cerchio di `raggioKm` in un riquadro di `latoPx`.
 *
 * Si sceglie il piu' stretto che ci sta ancora tutto: uno zoom in piu' taglia
 * fuori quello che si voleva vedere, e per un radar il bordo e' meta'
 * dell'informazione — la pioggia arriva da li'.
 */
export function zoomPerRaggio(lat, raggioKm, latoPx) {
  const raggio = numero(raggioKm);
  const lato = numero(latoPx);
  const dove = latitudine(lat);
  if (!raggio || raggio <= 0 || !lato || lato <= 0 || dove === null) return ZOOM_MINIMO;
  const metriVoluti = raggio * 2000;
  const ideale = Math.log2(
    (METRI_PER_PIXEL_ZERO * Math.cos((dove * Math.PI) / 180) * lato) / metriVoluti,
  );
  return Math.max(ZOOM_MINIMO, Math.min(ZOOM_MASSIMO, Math.floor(ideale)));
}

/**
 * La finestra di tessere intorno a un punto.
 *
 * Torna i quadratini con la loro posizione in pixel dentro il riquadro, gia'
 * spostati perche' il punto scelto finisca al centro. Chi disegna li mette
 * dove dice `sx`/`sy` e non fa nessun conto.
 */
export function finestraDiTessere(lat, lon, opzioni = {}) {
  const dove = latitudine(lat);
  const quanto = longitudine(lon);
  if (dove === null || quanto === null) return null;
  const lato = Math.max(64, numero(opzioni.latoPx) || 320);
  const alto = Math.max(64, numero(opzioni.altoPx) || lato);
  const tessera = numero(opzioni.lato) || LATO_TESSERA;
  const zoom =
    numero(opzioni.zoom) === null
      ? zoomPerRaggio(dove, numero(opzioni.raggioKm) || 30, Math.min(lato, alto))
      : Math.max(ZOOM_MINIMO, Math.min(ZOOM_MASSIMO, Math.round(numero(opzioni.zoom))));

  const centro = tesseraDelPunto(dove, quanto, zoom);
  /* Dove cade il centro dentro il riquadro, in pixel di mappa. */
  const centroPx = { x: centro.x * tessera, y: centro.y * tessera };
  const origine = { x: centroPx.x - lato / 2, y: centroPx.y - alto / 2 };

  const primaX = Math.floor(origine.x / tessera);
  const primaY = Math.floor(origine.y / tessera);
  const quanteX = Math.ceil((origine.x + lato) / tessera) - primaX;
  const quanteY = Math.ceil((origine.y + alto) / tessera) - primaY;

  const scala = 2 ** zoom;
  const tessere = [];
  for (let ry = 0; ry < quanteY; ry += 1) {
    for (let rx = 0; rx < quanteX; rx += 1) {
      const x = primaX + rx;
      const y = primaY + ry;
      /* Fuori dai poli non c'e' niente da chiedere; in longitudine invece il
       * mondo gira, e il quadratino a est dell'ultimo e' il primo. */
      if (y < 0 || y >= scala) continue;
      tessere.push({
        x: ((x % scala) + scala) % scala,
        y,
        sx: Math.round(x * tessera - origine.x),
        sy: Math.round(y * tessera - origine.y),
        lato: tessera,
      });
    }
  }
  return { zoom, lato, alto, tessera, tessere, metriPerPixel: metriPerPixel(dove, zoom) };
}

/**
 * Fin dove chiedere la pioggia: quello che dice la casella, o quel che si sa
 * del servizio.
 *
 * La casella vuota vale «quello che sappiamo di questo servizio»; uno zero
 * vale «nessun tetto, chiedigliela al livello della mappa» — che e' la strada
 * per chi ha un servizio che a quel livello risponde eccome, e non deve
 * pagare un numero misurato a casa d'altri.
 */
export function zoomDellaPioggia(config = {}, servizio = "") {
  const scritto = numero(config?.zoomPioggia);
  if (scritto !== null)
    return scritto <= 0 ? null : Math.max(ZOOM_MINIMO, Math.min(ZOOM_MASSIMO, Math.round(scritto)));
  const suo = numero(SERVIZI_RADAR[stringa(servizio)]?.zoomMassimo);
  /* E di un servizio che non e' in elenco — un indirizzo scritto a mano — si
   * sa ancora meno, non di piu'.
   *
   * Qui «non lo conosco» valeva «nessun tetto», e quello era il caso di chi ha
   * la plancia da piu' tempo: prima della tendina l'indirizzo della pioggia si
   * incollava a mano, e quelle configurazioni portano ancora
   * `servizio: "modello"`. La pioggia si chiedeva al livello della mappa — fino
   * a dodici — e tornava tutta «Zoom Level Not Supported» stampato dentro
   * (#109): la mappa coperta di scritte, cioe' esattamente il difetto che il
   * tetto e' nato per togliere, lasciato in piedi per chi non ha scelto dalla
   * tendina.
   *
   * Non sapere quanto regge un servizio non e' un motivo per chiedergli tutto:
   * si parte dal numero cauto che conosciamo — quello del servizio di serie —
   * e chi ha un servizio che a nove risponde eccome lo alza dalla casella, o
   * lo toglie del tutto con uno zero. Il numero effettivo si legge li' dentro,
   * come suggerimento della casella: non e' una regola nascosta. */
  return suo === null ? numero(SERVIZI_RADAR[SERVIZIO_DI_SERIE]?.zoomMassimo) : suo;
}

/**
 * La finestra dei quadratini della PIOGGIA, che puo' guardare piu' largo.
 *
 * «C'e' ancora quella scritta sullo zoom e non mi sembra di vedere le piogge.»
 * Dal campo: mappa di fondo disegnata bene, nota `z9 · RainViewer`, e sopra la
 * mappa i quadratini della pioggia tutti sostituiti dalla scritta «Zoom Level
 * Not Supported». Non e' il fondo — quello arriva — e' il radar, che a quel
 * livello risponde con una scritta stampata invece che con la pioggia.
 *
 * Un servizio che a un certo ingrandimento non ha piu' niente da dare non e' un
 * difetto della plancia; chiederglielo lo stesso, si'. Qui la pioggia si chiede
 * al livello piu' vicino che quel servizio serve, e i suoi quadratini si
 * ingrandiscono per coprire la stessa area: la mappa resta inquadrata com'era,
 * la pioggia diventa un po' piu' grossa. Non si perde niente di vero — la
 * griglia di un radar sta intorno al chilometro, molto piu' larga di un pixel a
 * questi livelli — e si guadagna una mappa senza scritte sopra.
 *
 * `finestra` e' quella gia' calcolata per il fondo. Se il tetto non morde,
 * torna la stessa: chi disegna non deve sapere se e' successo qualcosa.
 */
export function finestraDellaPioggia(lat, lon, finestra, zoomMassimo = null) {
  if (!finestra) return null;
  const tetto = numero(zoomMassimo);
  if (tetto === null || finestra.zoom <= tetto) return finestra;
  const salto = finestra.zoom - Math.max(ZOOM_MINIMO, Math.round(tetto));
  const fattore = 2 ** salto;
  /* Il quadratino si chiede GIA' grande, invece di rimpicciolire il riquadro e
   * moltiplicare dopo.
   *
   * Rimpicciolire e moltiplicare sembrava la stessa cosa e non lo era: il
   * riquadro ha un minimo di sessantaquattro pixel, e quando la divisione
   * scendeva sotto quel minimo i conti venivano fatti per un riquadro piu'
   * alto di quello vero. Moltiplicando dopo, quell'aggiunta si moltiplicava
   * con tutto il resto e la pioggia usciva scentrata — trentacinque pixel su
   * un riquadro 320×198 sceso da z9 a z7, e molto di piu' con un tetto piu'
   * basso: la pioggia disegnata da un'altra parte rispetto alla mappa sotto e'
   * peggio della pioggia che manca.
   *
   * Chiedendo la stessa finestra con il quadratino largo `T×fattore`, il mondo
   * misura `2^Zr × T × fattore = 2^Z × T` pixel: esattamente lo spazio del
   * fondo. Le posizioni escono gia' buone, e non c'e' niente da scalare. */
  const piu = finestraDiTessere(lat, lon, {
    latoPx: finestra.lato,
    altoPx: finestra.alto,
    zoom: finestra.zoom - salto,
    lato: finestra.tessera * fattore,
  });
  return piu || finestra;
}

/**
 * Perche' questo indirizzo non e' un modello di quadratini.
 *
 * «Ho inserito il link con l'indirizzo e non lo legge nemmeno.» L'indirizzo
 * incollato era `https://www.windy.com/?40.964,14.215,9` — la pagina del sito,
 * quella che si apre nel browser — e la plancia rispondeva «scrivi un indirizzo
 * con {z}/{x}/{y} dentro», che e' vero e non serve a niente: chi non sa cos'e'
 * un quadratino legge quella frase e ha ancora lo stesso problema.
 *
 * Sono due errori diversi e vanno detti diversi: l'indirizzo di un SITO, che
 * non diventera' mai un modello per quanto lo si aggiusti, e un indirizzo di
 * quadratini a cui manca un segnaposto, che si sistema aggiungendolo.
 *
 * Torna "" quando l'indirizzo va bene.
 */
export function problemaDellIndirizzo(indirizzo) {
  const testo = stringa(indirizzo);
  if (!testo) return "vuoto";
  if (/\{-?[zxy]\}/.test(testo)) {
    /* Un modello serio li ha tutti e tre: con solo `{z}` si chiederebbe sempre
     * lo stesso quadratino, e si vedrebbe un pezzo di mondo a caso. La riga
     * puo' essere `{y}` o `{-y}` — c'e' chi le conta dal basso — e sono la
     * stessa cosa detta al contrario. */
    return /\{z\}/.test(testo) && /\{x\}/.test(testo) && /\{-?y\}/.test(testo)
      ? ""
      : "segnaposto-a-meta";
  }
  if (/^https?:\/\//i.test(testo)) return "sito";
  return "senza-segnaposto";
}

/**
 * L'indirizzo di un quadratino, dal modello.
 *
 * Il modello e' quello che usano tutti — `{z}`, `{x}`, `{y}` — piu' `{s}` per
 * i servizi che girano su piu' sottodomini e `{-y}` per quelli che contano le
 * righe dal basso. Senza segnaposto non e' un modello: torna stringa vuota,
 * che e' meglio di un indirizzo che chiede sempre lo stesso quadratino.
 */
export function urlDellaTessera(modello, tessera = {}, zoom = 0, sottodomini = "abc") {
  const testo = stringa(modello);
  if (!testo || !/\{[zxy]\}/.test(testo)) return "";
  const scala = 2 ** zoom;
  const lettera = sottodomini
    ? sottodomini[Math.abs((tessera.x || 0) + (tessera.y || 0)) % sottodomini.length]
    : "";
  return testo
    .replaceAll("{z}", String(zoom))
    .replaceAll("{x}", String(tessera.x ?? 0))
    .replaceAll("{y}", String(tessera.y ?? 0))
    .replaceAll("{-y}", String(scala - 1 - (tessera.y ?? 0)))
    .replaceAll("{s}", lettera);
}

/**
 * Dove guardare, deciso in ordine di quanto e' esplicito.
 *
 * Prima le coordinate scritte a mano — chi le ha scritte le vuole. Poi la zona
 * di Home Assistant che si e' scelta: le zone hanno un nome e delle coordinate,
 * e sono la risposta al «oppure il comune» senza tirare dentro un servizio che
 * traduce nomi in punti — quel servizio saprebbe dove abita chi guarda, e per
 * una cosa che Home Assistant sa gia' non vale la pena. Per ultima la casa,
 * che e' il posto giusto per quasi tutti e non chiede niente.
 */
export function luogoDelRadar(config = {}, states = {}, casa = {}) {
  const scritte = {
    lat: latitudine(config.lat),
    lon: longitudine(config.lon),
  };
  if (scritte.lat !== null && scritte.lon !== null)
    return { ...scritte, da: "scritte", nome: stringa(config.nome) };

  const zona = stringa(config.zona);
  if (zona) {
    const stato = states?.[zona];
    const lat = latitudine(stato?.attributes?.latitude);
    const lon = longitudine(stato?.attributes?.longitude);
    if (lat !== null && lon !== null)
      return { lat, lon, da: "zona", nome: stringa(stato?.attributes?.friendly_name) || zona };
  }

  const dellaCasa = states?.["zone.home"]?.attributes || {};
  const lat = latitudine(dellaCasa.latitude ?? casa.latitude);
  const lon = longitudine(dellaCasa.longitude ?? casa.longitude);
  /* Il nome lo da' la zona; quando la casa arriva dalla configurazione di Home
   * Assistant — `get_config`, che porta `location_name` — si usa quello: e' la
   * stessa parola che sta in cima alla plancia. */
  if (lat !== null && lon !== null)
    return {
      lat,
      lon,
      da: "casa",
      nome: stringa(dellaCasa.friendly_name) || stringa(casa.location_name),
    };
  return null;
}

/**
 * Le zone di Home Assistant che si possono scegliere come posto.
 *
 * Casa resta fuori: e' gia' quello che si vede senza scegliere niente, e
 * averla anche in elenco vorrebbe dire la stessa voce scritta due volte.
 */
export function zoneDisponibili(states = {}) {
  return Object.entries(states || {})
    .filter(([id, stato]) => {
      if (!id.startsWith("zone.") || id === "zone.home") return false;
      const a = stato?.attributes || {};
      return latitudine(a.latitude) !== null && longitudine(a.longitude) !== null;
    })
    .map(([id, stato]) => ({
      entity: id,
      nome: stringa(stato?.attributes?.friendly_name) || id.slice(5),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

/* ── i servizi che si possono scegliere ──────────────────────────────────
 *
 * «Il meteo radar non va: se metto casa non si vede nulla.»
 *
 * Non si vedeva niente perche' non c'era niente da cui prendere i quadratini:
 * il posto si sceglieva — casa, una zona, due coordinate — ma l'indirizzo del
 * servizio andava scritto a mano, e chi non lo sa scrivere si trovava un radar
 * che sapeva DOVE guardare e non COSA. Un radar cosi' e' una cornice vuota.
 *
 * Qui ci sono i servizi che si conoscono, come dati: il nome, l'indirizzo a
 * modello e, per chi ne ha bisogno, da dove si prende il fotogramma piu'
 * recente. Sono una tendina nella configurazione, non un ripiego silenzioso:
 * finche' non se ne sceglie uno la plancia non bussa a nessuno di loro, perche'
 * i quadratini che si chiedono dicono a chi li serve quale pezzo di mondo si
 * sta guardando. Chi lo sceglie lo sa, ed e' scritto accanto alla tendina.
 *
 * RainViewer pubblica un elenco di fotogrammi — ogni dieci minuti uno — e i
 * quadratini di ciascuno stanno sotto il percorso che l'elenco indica: senza
 * quell'elenco non c'e' indirizzo, ed e' per questo che il modello porta
 * `{host}` e `{path}` oltre ai soliti `{z}/{x}/{y}`. La tavolozza 2 e' quella
 * blu che usa il suo stesso sito, sfumata e con la neve.
 */
export const SERVIZI_RADAR = Object.freeze({
  rainviewer: Object.freeze({
    nome: "RainViewer",
    elenco: "https://api.rainviewer.com/public/weather-maps.json",
    modello: "{host}{path}/256/{z}/{x}/{y}/2/1_1.png",
    /* Ogni quanto l'elenco vale la pena di rileggerlo: i fotogrammi nascono
     * ogni dieci minuti, e rileggerlo piu' spesso e' chiedere la stessa cosa. */
    ogni: 10 * 60 * 1000,
    /* Fin dove risponde con la pioggia invece che con una scritta.
     *
     * Questo numero non viene da un manuale: viene da una schermata. Una
     * plancia con raggio trenta chilometri chiedeva `z9`, e i quadratini
     * tornavano tutti «Zoom Level Not Supported» — l'elenco dei fotogrammi
     * invece arrivava, quindi il servizio c'era e a quel livello non serviva.
     *
     * Da quella schermata si sa solo che nove e' troppo. Sette e' il massimo
     * che la documentazione di RainViewer dichiara per i quadratini della
     * mappa meteo, ed e' la lettura che ha retto alla revisione: fermarsi a
     * otto avrebbe lasciato la scritta a chi calcola otto — cioe' a schermi di
     * poco piu' stretti di quello della segnalazione — e avrebbe rifatto lo
     * stesso difetto un gradino piu' in basso.
     *
     * Chi ha un servizio che a nove risponde eccome non paga questo numero:
     * la casella nella scheda lo alza, lo abbassa, o lo toglie del tutto. Un
     * numero che nasce da una schermata sola non e' una legge, e sta dove si
     * puo' cambiare. */
    zoomMassimo: 7,
  }),
});

/* Le mappe di fondo fra cui scegliere. Un radar senza una mappa sotto e' una
 * macchia colorata: si vede che piove, non si vede dove.
 *
 * Perche' ce n'e' piu' d'una, e perche' quella di serie e' cambiata (#529).
 *
 * «Quando uso l'app companion su cellulare vedo la mappa, se apro HA su PC mi
 * da' un messaggio di errore 403» — e dal secondo che l'ha confermato: «oggi da
 * me pioveva e vedevo la perturbazione ma non la mappa». Cioe' la pioggia
 * arriva e il fondo no.
 *
 * Il fondo era `tile.openstreetmap.org`, che e' il server della fondazione
 * OpenStreetMap: e' fatto per il loro sito, lo pagano i volontari, e le loro
 * regole d'uso chiedono che chi ne fa un uso pesante si serva altrove. Chi non
 * si adegua lo bloccano, e bloccano guardando `User-Agent` e `Referer` — che
 * e' anche il motivo per cui dal telefono si vedeva e dal computer no: basta
 * che il browser, o una difesa anti-tracciamento, non mandi il `Referer` e la
 * risposta diventa 403. Una plancia distribuita a centinaia di case e'
 * esattamente l'uso che quelle regole escludono: il 403 non e' un guasto da
 * aggirare, e' la risposta prevista. Si sta altrove.
 *
 * Non da CARTO, pero': i suoi quadratini gratuiti oggi tornano stampati «API
 * Key Required» — lo abbiamo gia' pagato una volta, e nel frattempo e' toccato
 * anche alla mappa di Home Assistant, che usa lo stesso servizio. Una chiave
 * non possiamo chiederla a chi installa la plancia.
 *
 * Restano i fondi di Esri, che pubblica i suoi quadratini raster senza chiave
 * (la chiave la vogliono le mappe vettoriali) e chiede in cambio che il suo
 * nome si veda: sta nella legenda, ed e' il motivo per cui da qui in poi ogni
 * fondo si porta dietro la sua `attribuzione`.
 *
 * E siccome questa e' la seconda volta che un servizio gratuito chiude la
 * porta, la tendina non ne ha piu' uno solo: cambiarlo e' due tocchi, e quando
 * il fondo non risponde la plancia adesso lo dice invece di lasciare la
 * pioggia sospesa sul nulla. */
export const FONDI_MAPPA = Object.freeze({
  esri: Object.freeze({
    nome: "Esri · Strade",
    modello:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attribuzione: "Esri",
  }),
  /* Grigio chiaro: sotto i colori della pioggia si legge meglio di una mappa
   * a colori pieni, che con il rosso del temporale sopra diventa una zuppa. */
  esriChiaro: Object.freeze({
    nome: "Esri · Grigio chiaro",
    modello:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribuzione: "Esri",
  }),
});

/* CARTO non c'e' piu': i suoi quadratini gratuiti oggi tornano stampati «API
 * Key Required» e «Zoom Level Not Supported» — una mappa piena di scritte al
 * posto delle strade (visto sul campo). Chi l'aveva scelto passa alla mappa di
 * serie senza dover toccare niente.
 *
 * E adesso nemmeno OpenStreetMap, che e' la seconda meta' della stessa storia.
 *
 * Il loro server e' quello del sito di OpenStreetMap, tenuto da volontari, e le
 * regole d'uso escludono un uso come il nostro: chi non si adegua viene
 * bloccato guardando `Referer` e `User-Agent`. Per questo non era gia' piu'
 * quello di serie (#529) — ma restava in tendina, «a chi funziona non si toglie
 * niente».
 *
 * Dal campo (#29) la fotografia di cosa vuol dire sceglierlo oggi: i quadratini
 * arrivano, e dentro c'e' stampato «403 — Access blocked. App is not following
 * the tile usage policy of OpenStreetMap's volunteer-run servers». Una mappa
 * fatta di scritte rosse, identica a quella di CARTO, e chi la vede non pensa
 * «ho scelto un servizio che mi blocca»: pensa che sia rotta la plancia. La
 * segnalazione infatti si chiamava «la mappa non funziona».
 *
 * Una voce di tendina che risponde cosi' non e' una scelta, e' una trappola:
 * si ritira, e chi l'aveva scelta si ritrova la mappa di serie senza dover
 * toccare niente. */
export const FONDI_RITIRATI = Object.freeze({ carto: "esri", osm: "esri" });

/* Ma «carto» non e' solo una parola nella tendina.
 *
 * La tendina e' arrivata dopo: prima si scriveva l'indirizzo a mano, e chi
 * aveva incollato quello di CARTO se lo e' tenuto — dentro `fondo` o dentro
 * `fondoModello` c'e' un indirizzo, non la chiave, e il cambio di sopra non lo
 * tocca. Quelle plance continuano a chiedere quadratini a un servizio che
 * risponde con la scritta al posto della mappa, e chi guarda vede «Zoom Level
 * Not Supported» sopra le sue strade senza sapere perche'. Un indirizzo si
 * riconosce dal suo ospite: se e' quello, si passa alla mappa di serie. */
const OSPITI_RITIRATI = [
  /(^|\.)cartocdn\.com$/i,
  /(^|\.)carto\.com$/i,
  /(^|\.)tile\.openstreetmap\.org$/i,
  /(^|\.)tile\.osm\.org$/i,
];

/** Se un indirizzo di tessere e' di un servizio che abbiamo ritirato. */
export function indirizzoRitirato(modello) {
  const testo = stringa(modello);
  if (!testo) return false;
  /* I segnaposto non fanno un indirizzo valido per `URL`: si tolgono prima. */
  const pulito = testo.replaceAll(/\{-?[a-z]\}/gi, "1");
  let ospite = "";
  try {
    ospite = new URL(pulito).hostname;
  } catch (_errore) {
    const trovato = /^[a-z]+:\/\/([^/?#]+)/i.exec(pulito);
    ospite = trovato ? trovato[1] : "";
  }
  if (!ospite) return false;
  return OSPITI_RITIRATI.some((forma) => forma.test(ospite));
}

/* ── Windy, che non e' un servizio di tessere ─────────────────────────────
 *
 * «Vorrei il radar di Windy.» Windy non pubblica quadratini gratuiti: offre
 * una mappa da mettere dentro una pagina, `embed.windy.com/embed.html`, che
 * ha la sua pioggia, la sua legenda e il suo orologio. Non e' un modello da
 * riempire ma una pagina intera, e allora si mostra com'e', in un riquadro.
 *
 * Un riquadro e' una porta piu' larga di un'immagine, e qui la porta e' una
 * sola: l'indirizzo lo costruisce SEMPRE questo modulo, partendo da un'origine
 * scritta qui sotto e da tre numeri e una parola — punto, zoom, strato. Un
 * collegamento incollato non entra mai nel riquadro: se ne leggono i numeri e
 * si rifa' l'indirizzo da capo. Prima di metterlo nel riquadro lo si controlla
 * ancora (`cornicePermessa`), cosi' anche un difetto di qui sopra non apre la
 * plancia a un'altra pagina. */
export const SERVIZIO_WINDY = "windy";
export const ORIGINE_WINDY = "https://embed.windy.com";
const PAGINA_WINDY = "/embed.html";
/* Le pagine di Windy da cui si sanno leggere i numeri: la seconda e' quella
 * vecchia del suo generatore, che c'e' ancora nei collegamenti in giro. */
const PAGINE_WINDY_LETTE = new Set([PAGINA_WINDY, "/embed2.html"]);
const OSPITI_DEL_SITO_WINDY = new Set(["windy.com", "www.windy.com"]);
/* Gli strati che hanno senso in un radar della pioggia: il radar vero, e la
 * pioggia prevista. Un collegamento col vento o con le nuvole diventa radar:
 * il riquadro si chiama «Radar pioggia». */
export const STRATI_WINDY = Object.freeze(["radar", "rain"]);
/* La mappa di Windy va da tutto il mondo alle strade; per la pioggia
 * intorno a casa servono i livelli di mezzo, da regione a citta'. */
export const ZOOM_WINDY = Object.freeze({ minimo: 3, massimo: 11, diSerie: 8 });
/* Cosa serve alla pagina di Windy per funzionare, e niente di piu':
 * - gli script, senza i quali e' una pagina bianca;
 * - la sua origine, perche' tiene le sue preferenze nella sua memoria — senza
 *   e' un'origine opaca e quella memoria la rifiuta. E' un'origine diversa
 *   dalla plancia, quindi non vede niente della plancia ne' di Home Assistant.
 * Niente finestre nuove, niente moduli, niente navigazione della pagina di
 * sopra: un tocco sul suo logo non porta via la plancia. */
export const SANDBOX_WINDY = "allow-scripts allow-same-origin";

const NUMERO_SCRITTO = /^-?\d{1,3}(\.\d+)?$/;

/** Uno zoom per Windy, dentro i livelli che servono a un radar, o `null`. */
export function zoomWindy(valore) {
  const n = numero(valore);
  if (n === null) return null;
  return Math.max(ZOOM_WINDY.minimo, Math.min(ZOOM_WINDY.massimo, Math.round(n)));
}

function stratoWindy(parola) {
  const detta = stringa(parola).toLowerCase();
  return STRATI_WINDY.includes(detta) ? detta : "radar";
}

/**
 * L'indirizzo della mappa di Windy, costruito da qui: punto, zoom e strato,
 * piu' le unita' — millimetri, gradi e chilometri orari. Nient'altro della
 * plancia ci finisce dentro. Vuoto se il punto non e' un punto.
 */
export function indirizzoWindy({ lat, lon, zoom, strato } = {}) {
  const dove = latitudine(lat);
  const quanto = longitudine(lon);
  if (dove === null || quanto === null) return "";
  const overlay = stratoWindy(strato);
  const parametri = new URLSearchParams({
    type: "map",
    location: "coordinates",
    metricRain: "mm",
    metricTemp: "°C",
    metricWind: "km/h",
    zoom: String(zoomWindy(zoom) ?? ZOOM_WINDY.diSerie),
    overlay,
    product: overlay === "radar" ? "radar" : "ecmwf",
    level: "surface",
    lat: dove.toFixed(4),
    lon: quanto.toFixed(4),
  });
  return `${ORIGINE_WINDY}${PAGINA_WINDY}?${parametri}`;
}

/**
 * Se un indirizzo si puo' mettere nel riquadro: solo la pagina di Windy fatta
 * per stare dentro le altre, in https, senza credenziali, porte o ancore.
 * Qualunque altra cosa — un altro sito, `javascript:`, `data:`, un ospite che
 * somiglia — e' un no.
 */
export function cornicePermessa(indirizzo) {
  const testo = stringa(indirizzo);
  if (!testo) return false;
  let url;
  try {
    url = new URL(testo);
  } catch (_errore) {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.origin === ORIGINE_WINDY &&
    !url.username &&
    !url.password &&
    !url.port &&
    !url.hash &&
    url.pathname === PAGINA_WINDY
  );
}

/**
 * Un collegamento di Windy incollato, letto: dove guardava, a che zoom e con
 * quale strato. `null` se non e' di Windy.
 *
 * I collegamenti del sito hanno i numeri dopo il punto di domanda —
 * `windy.com/-Radar-radar?radar,45.46,9.19,8`, `windy.com/?45.46,9.19,8` — a
 * volte con un'ora in mezzo (`?rain,2026101812,45.4,9.1,8`), che non e' una
 * latitudine e si salta. Quelli della pagina da incorporare li hanno per
 * nome: `lat`, `lon`, `zoom`, `overlay`. Un collegamento di Windy senza
 * numeri e' comunque Windy: il posto lo da' casa.
 */
export function daIndirizzoWindy(indirizzo) {
  const testo = stringa(indirizzo);
  if (!testo || !/^https?:\/\//i.test(testo)) return null;
  let url;
  try {
    url = new URL(testo);
  } catch (_errore) {
    return null;
  }
  if (url.username || url.password || url.port) return null;
  const ospite = url.hostname.toLowerCase();
  if (ospite === "embed.windy.com") {
    if (!PAGINE_WINDY_LETTE.has(url.pathname)) return null;
    const p = url.searchParams;
    const lat = latitudine(p.get("lat"));
    const lon = longitudine(p.get("lon"));
    const insieme = lat !== null && lon !== null;
    return {
      lat: insieme ? lat : null,
      lon: insieme ? lon : null,
      zoom: zoomWindy(p.get("zoom")),
      strato: stratoWindy(p.get("overlay")),
    };
  }
  if (!OSPITI_DEL_SITO_WINDY.has(ospite)) return null;
  let domanda = "";
  try {
    domanda = decodeURIComponent(url.search.slice(1));
  } catch (_errore) {
    domanda = url.search.slice(1);
  }
  const pezzi = domanda.split(/[,&]/).map((pezzo) => pezzo.trim());
  let lat = null;
  let lon = null;
  let zoom = null;
  for (let i = 0; i + 1 < pezzi.length; i += 1) {
    if (!NUMERO_SCRITTO.test(pezzi[i]) || !NUMERO_SCRITTO.test(pezzi[i + 1])) continue;
    const a = latitudine(pezzi[i]);
    const b = longitudine(pezzi[i + 1]);
    if (a === null || b === null) continue;
    lat = a;
    lon = b;
    zoom = /^\d{1,2}$/.test(pezzi[i + 2] || "") ? zoomWindy(pezzi[i + 2]) : null;
    break;
  }
  /* Lo strato: la prima parola della domanda, o l'ultima del percorso
   * (`/-Radar-radar`, `/it/-Pioggia-neve-rain`). */
  const parola = pezzi.find((pezzo) => /^[a-z]+$/i.test(pezzo));
  const delPercorso = url.pathname.split(/[/-]/).filter(Boolean).pop() || "";
  const strato = STRATI_WINDY.includes(stringa(parola).toLowerCase())
    ? stringa(parola).toLowerCase()
    : stratoWindy(delPercorso);
  return { lat, lon, zoom, strato };
}

/* Quanti fotogrammi si tengono per animare: sei, cioe' l'ultima ora.
 *
 * RainViewer ne pubblica uno ogni dieci minuti e ne tiene un paio d'ore. Sei
 * bastano a vedere da che parte va un fronte — che e' la domanda a cui serve
 * un radar animato — e sono sei giri di quadratini invece di uno: prenderli
 * tutti costerebbe traffico a chi guarda e al servizio, per un pezzo di storia
 * che nessuno sta guardando. */
export const FOTOGRAMMI_ANIMATI = 6;

/**
 * I fotogrammi dell'elenco di RainViewer, dal piu' vecchio al piu' recente.
 *
 * L'elenco ha la forma `{ host, radar: { past: [{ time, path }], nowcast: [...] } }`.
 * Si prendono solo i **passati**, che sono i misurati: i «nowcast» sono
 * previsioni, e un radar che mostra una previsione insieme al presente, senza
 * dirlo, racconta come successa una cosa che non e' successa.
 *
 * Con un elenco storto si torna un elenco vuoto, e chi disegna sa che non c'e'
 * niente da chiedere.
 */
export function fotogrammiRainViewer(elenco, quanti = FOTOGRAMMI_ANIMATI) {
  const host = stringa(elenco?.host);
  if (!host) return [];
  const tetto = Number(quanti);
  const quanti_ = Number.isFinite(tetto) && tetto > 0 ? Math.floor(tetto) : FOTOGRAMMI_ANIMATI;
  const passati = Array.isArray(elenco?.radar?.past) ? elenco.radar.past : [];
  const puliti = passati.filter((voce) => stringa(voce?.path));
  return puliti.slice(-quanti_).map((voce) => {
    const quando = Number(voce.time);
    return {
      host: host.replace(/\/+$/, ""),
      path: stringa(voce.path),
      time: Number.isFinite(quando) ? quando : null,
    };
  });
}

/**
 * Il fotogramma piu' recente dell'elenco di RainViewer, o `null`.
 *
 * E' l'ultimo di quelli sopra: un radar fermo mostra l'adesso, ed e' quello
 * che si vede anche quando l'animazione e' spenta.
 */
export function fotogrammaRainViewer(elenco) {
  const tutti = fotogrammiRainViewer(elenco, FOTOGRAMMI_ANIMATI);
  return tutti.length ? tutti[tutti.length - 1] : null;
}

/**
 * Il modello di indirizzo di un servizio, col suo fotogramma dentro.
 *
 * Torna stringa vuota quando il servizio non si conosce o il fotogramma manca:
 * un modello a meta' chiederebbe quadratini a un indirizzo che non esiste.
 */
export function modelloDelServizio(servizio, fotogramma = null) {
  const scelto = SERVIZI_RADAR[stringa(servizio)];
  if (!scelto) return "";
  let modello = scelto.modello;
  if (modello.includes("{host}") || modello.includes("{path}")) {
    const host = stringa(fotogramma?.host);
    const path = stringa(fotogramma?.path);
    if (!host || !path) return "";
    modello = modello.replaceAll("{host}", host).replaceAll("{path}", path);
  }
  return /\{[zxy]\}/.test(modello) ? modello : "";
}

/**
 * Un modello di indirizzo per ogni fotogramma, nell'ordine in cui sono
 * successi. I fotogrammi che non danno un modello buono restano fuori: un
 * buco in mezzo all'animazione e' un lampo di mappa vuota.
 */
export function modelliDelServizio(servizio, fotogrammi = []) {
  const elenco = Array.isArray(fotogrammi) ? fotogrammi : [];
  return elenco
    .map((fotogramma) => ({ modello: modelloDelServizio(servizio, fotogramma), fotogramma }))
    .filter((voce) => voce.modello);
}

/**
 * Il modello della mappa di fondo, dalla configurazione.
 *
 * `fondo` e' una chiave della tendina — `osm`, `carto` — oppure `modello` con
 * l'indirizzo scritto in `fondoModello`. Chi aveva scritto l'indirizzo dentro
 * `fondo` stesso, com'era prima della tendina, continua a vederlo: un
 * indirizzo con i segnaposto e' un modello, comunque sia arrivato.
 */
/* Quello che c'e' di serie: la pioggia da RainViewer, la mappa sotto da CARTO.
 * «Se metto casa non si vede nulla» era una cornice vuota perche' nessun
 * servizio era scelto; adesso il radar parte con questi, e chi non vuole che
 * la plancia bussi a nessuno sceglie «Nessuno» apposta. */
export const SERVIZIO_DI_SERIE = "rainviewer";
/* Quella di serie e' Esri, non piu' OpenStreetMap (#529): le ragioni stanno
 * accanto a `FONDI_MAPPA`. E adesso non e' piu' nemmeno una scelta possibile:
 * vedi `FONDI_RITIRATI`, che dice perche'. */
export const FONDO_DI_SERIE = "esri";
export const NIENTE = Object.freeze(["nessuno", "nessuna", "none"]);

/**
 * La mappa di fondo scelta: il suo indirizzo e il nome di chi la disegna.
 *
 * Le due domande hanno una risposta sola — quale fondo si sta guardando — e
 * quindi un posto solo: rispondere due volte vorrebbe dire stampare il nome di
 * un servizio mentre se ne disegna un altro, che e' peggio di non stamparlo.
 */
export function fondoDelRadar(config = {}) {
  const niente = { modello: "", attribuzione: "" };
  const voce = (preset) => ({
    modello: preset.modello,
    attribuzione: stringa(preset.attribuzione),
  });
  const dellaSerie = FONDI_MAPPA[FONDO_DI_SERIE];
  let fondo = stringa(config?.fondo);
  if (NIENTE.includes(fondo.toLowerCase())) return niente;
  if (FONDI_RITIRATI[fondo]) fondo = FONDI_RITIRATI[fondo];
  if (FONDI_MAPPA[fondo]) return voce(FONDI_MAPPA[fondo]);
  /* Un indirizzo scritto a mano vale finche' il suo servizio risponde: quello
   * di CARTO non risponde piu', e si torna alla mappa di serie invece di
   * disegnare le sue scritte. Di chi sia una mappa scritta a mano non lo
   * sappiamo, e non lo si inventa: nessuna firma. */
  const suo = (indirizzo) =>
    indirizzoRitirato(indirizzo) ? voce(dellaSerie) : { modello: indirizzo, attribuzione: "" };
  if (fondo === "modello") {
    const mio = stringa(config?.fondoModello);
    return /\{[zxy]\}/.test(mio) ? suo(mio) : niente;
  }
  if (/\{[zxy]\}/.test(fondo)) return suo(fondo);
  if (!fondo) return voce(dellaSerie);
  return niente;
}

export function modelloDelFondo(config = {}) {
  return fondoDelRadar(config).modello;
}

/** Il nome da stampare sotto la mappa: Esri lo chiede, OpenStreetMap pure. */
export function attribuzioneDelFondo(config = {}) {
  return fondoDelRadar(config).attribuzione;
}

/* ── la pioggia delle prossime ore (Open-Meteo) ───────────────────────── */

/* «Da info un'ora indietro fino ad ora, deve dare info in avanti.»
 *
 * Il radar misura: i suoi fotogrammi sono tutti passati, e RainViewer non
 * pubblica piu' la sua previsione (`nowcast` arriva vuoto). In avanti la
 * mappa non puo' andare. Quello che si puo' dire e' la pioggia prevista
 * per casa, a quarti d'ora: Open-Meteo la da' gratis e senza chiave, dai
 * modelli a maglia fitta (in Italia ICON-D2 e AROME). Sotto la mappa, una
 * striscia: le prossime tre ore, e una frase.
 *
 * La posizione si manda arrotondata al centesimo di grado (circa un
 * chilometro): per la pioggia basta, e casa non esce piu' precisa di cosi'. */
export const QUARTI_IN_AVANTI = 12;
export const PIOGGIA_OGNI = 15 * 60 * 1000;

export function indirizzoPioggiaInArrivo(lat, lon) {
  const la = Number(lat);
  const lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return "";
  if (Math.abs(la) > 90 || Math.abs(lo) > 180) return "";
  const parametri = [
    `latitude=${la.toFixed(2)}`,
    `longitude=${lo.toFixed(2)}`,
    "minutely_15=precipitation",
    `forecast_minutely_15=${QUARTI_IN_AVANTI + 1}`,
    "timeformat=unixtime",
    "timezone=auto",
  ];
  return `https://api.open-meteo.com/v1/forecast?${parametri.join("&")}`;
}

/**
 * I quarti d'ora che vengono, dalla risposta di Open-Meteo:
 * `[{ t, mm }]`, `t` in secondi e `mm` la pioggia di quel quarto. Il quarto
 * gia' finito resta fuori; quello in corso no, e' l'adesso. Una risposta
 * storta da' un elenco vuoto.
 */
export function quartiDiPioggia(risposta, adesso = Date.now(), quanti = QUARTI_IN_AVANTI) {
  const tempi = risposta?.minutely_15?.time;
  const piogge = risposta?.minutely_15?.precipitation;
  if (!Array.isArray(tempi) || !Array.isArray(piogge)) return [];
  const ora = Number(adesso) / 1000;
  const fuori = [];
  for (const [indice, grezzo] of tempi.entries()) {
    const t = Number(grezzo);
    if (!Number.isFinite(t) || t + 15 * 60 <= ora) continue;
    const mm = Number(piogge[indice]);
    fuori.push({ t, mm: Number.isFinite(mm) && mm > 0 ? Math.round(mm * 100) / 100 : 0 });
    if (fuori.length >= quanti) break;
  }
  return fuori;
}

/* Quanto piove, a parole: millimetri all'ora (il quarto per quattro), con
 * le soglie di chi fa le previsioni — sotto 2,5 debole, fino a 7,5
 * moderata, sopra forte. Sotto un decimo in un quarto d'ora non piove. */
export function forzaDellaPioggia(mm) {
  const quarto = Number(mm);
  if (!Number.isFinite(quarto) || quarto < 0.1) return "";
  const allOra = quarto * 4;
  if (allOra < 2.5) return "debole";
  if (allOra < 7.5) return "moderata";
  return "forte";
}

const FORZE = ["", "debole", "moderata", "forte"];

/**
 * La frase sopra la striscia, come dati: `{ caso, forza, da, a }`, con `da`
 * e `a` in secondi. I casi:
 *  - `asciutto`  niente pioggia nei quarti che si vedono;
 *  - `arriva`    non piove adesso, comincia a `da`;
 *  - `smette`    piove adesso e smette a `a`;
 *  - `continua`  piove adesso e per tutti i quarti che si vedono.
 * `forza` e' la piu' forte fra i quarti di pioggia di cui si parla.
 */
export function previsioneDellaPioggia(quarti = []) {
  if (!Array.isArray(quarti) || !quarti.length) return null;
  const piove = (q) => Boolean(forzaDellaPioggia(q?.mm));
  const piuForte = (elenco) =>
    elenco.reduce(
      (meglio, q) =>
        FORZE.indexOf(forzaDellaPioggia(q.mm)) > FORZE.indexOf(meglio)
          ? forzaDellaPioggia(q.mm)
          : meglio,
      "",
    );
  if (!quarti.some(piove)) return { caso: "asciutto", forza: "", da: null, a: null };
  if (piove(quarti[0])) {
    const fine = quarti.findIndex((q) => !piove(q));
    if (fine < 0) return { caso: "continua", forza: piuForte(quarti), da: quarti[0].t, a: null };
    return {
      caso: "smette",
      forza: piuForte(quarti.slice(0, fine)),
      da: quarti[0].t,
      a: quarti[fine].t,
    };
  }
  const inizio = quarti.findIndex(piove);
  const dopo = quarti.slice(inizio);
  const fine = dopo.findIndex((q) => !piove(q));
  return {
    caso: "arriva",
    forza: piuForte(fine < 0 ? dopo : dopo.slice(0, fine)),
    da: quarti[inizio].t,
    a: fine < 0 ? null : dopo[fine].t,
  };
}

/* ── la mappa in avanti (Open-Meteo a griglia) ────────────────────────── */

/* «Il radar continua a fermarsi all'ora attuale e non mostra in avanti
 * almeno 2 ore.»
 *
 * Il radar misura, e RainViewer la sua previsione non la pubblica piu': in
 * avanti una mappa di quadratini non c'e'. Quello che c'e' e' la previsione
 * dei modelli a maglia fitta (in Italia ICON-2I e ICON-D2, un paio di
 * chilometri), che Open-Meteo da' gratis e senza chiave a quarti d'ora. Se
 * la si chiede per una griglia di punti sopra la zona che si guarda, ogni
 * mezz'ora diventa un'immagine: la stessa scala di colori del radar, dopo
 * l'adesso, fino a tre ore. E' una previsione, non una misura, e lo dice:
 * l'ora del fotogramma porta scritto «previsione».
 *
 * La griglia sta su multipli fissi di grado, non sui pixel del riquadro: un
 * riquadro che cambia di qualche pixel chiede gli stessi punti, e non una
 * richiesta nuova. */
export const PASSI_IN_AVANTI = 6;
export const QUARTI_PER_PASSO = 2;
export const COLONNE_IN_AVANTI = 9;
export const MAPPA_IN_AVANTI_OGNI = 30 * 60 * 1000;
const GRADINO_DELLA_GRIGLIA = 0.05;

const giu = (valore, passo) => Math.floor(valore / passo) * passo;
const su = (valore, passo) => Math.ceil(valore / passo) * passo;
const tondo = (valore) => Math.round(valore * 100) / 100;

/* I bordi del riquadro in gradi: il punto in alto a sinistra e quello in
 * basso a destra, dalla stessa aritmetica che mette i quadratini. */
function bordiDelRiquadro(lat, lon, finestra) {
  const tessera = finestra.tessera || LATO_TESSERA;
  const centro = tesseraDelPunto(lat, lon, finestra.zoom);
  const origine = {
    x: centro.x * tessera - finestra.lato / 2,
    y: centro.y * tessera - finestra.alto / 2,
  };
  const nordOvest = puntoDellaTessera(origine.x / tessera, origine.y / tessera, finestra.zoom);
  const sudEst = puntoDellaTessera(
    (origine.x + finestra.lato) / tessera,
    (origine.y + finestra.alto) / tessera,
    finestra.zoom,
  );
  return { nordOvest, sudEst, origine, tessera };
}

/**
 * I punti per cui chiedere la previsione, e dove cade la loro immagine nel
 * riquadro: `{ colonne, righe, punti: [{lat, lon}], sx, sy, larga, alta }`,
 * i punti riga per riga da nord-ovest. `null` se il posto non va.
 */
export function grigliaInAvanti(lat, lon, finestra, colonne = COLONNE_IN_AVANTI) {
  const dove = latitudine(lat);
  const quanto = longitudine(lon);
  if (dove === null || quanto === null || !finestra?.lato || !finestra?.alto) return null;
  const { nordOvest, sudEst, origine, tessera } = bordiDelRiquadro(dove, quanto, finestra);
  const ovest = giu(nordOvest.lon, GRADINO_DELLA_GRIGLIA);
  const est = su(sudEst.lon, GRADINO_DELLA_GRIGLIA);
  const nord = su(nordOvest.lat, GRADINO_DELLA_GRIGLIA);
  const sud = giu(sudEst.lat, GRADINO_DELLA_GRIGLIA);
  const quante = Math.max(3, Math.round(colonne));
  /* Le righe seguono i chilometri, non i gradi: un grado di longitudine qui
   * e' piu' corto di uno di latitudine. */
  const kmLarga = (est - ovest) * 111.32 * Math.cos((dove * Math.PI) / 180);
  const kmAlta = (nord - sud) * 110.57;
  const righe = Math.max(3, Math.min(quante, Math.round((quante - 1) * (kmAlta / kmLarga)) + 1));
  const punti = [];
  for (let r = 0; r < righe; r += 1) {
    for (let c = 0; c < quante; c += 1) {
      punti.push({
        lat: tondo(nord - ((nord - sud) * r) / (righe - 1)),
        lon: tondo(ovest + ((est - ovest) * c) / (quante - 1)),
      });
    }
  }
  const angolo = (la, lo) => {
    const p = tesseraDelPunto(la, lo, finestra.zoom);
    return { x: p.x * tessera - origine.x, y: p.y * tessera - origine.y };
  };
  const alto = angolo(nord, ovest);
  const basso = angolo(sud, est);
  return {
    colonne: quante,
    righe,
    punti,
    sx: Math.round(alto.x),
    sy: Math.round(alto.y),
    larga: Math.round(basso.x - alto.x),
    alta: Math.round(basso.y - alto.y),
  };
}

/** La domanda a Open-Meteo per tutti i punti della griglia, in una volta. */
export function indirizzoMappaInAvanti(griglia) {
  const punti = Array.isArray(griglia?.punti) ? griglia.punti : [];
  if (!punti.length) return "";
  const parametri = [
    `latitude=${punti.map((p) => p.lat.toFixed(2)).join(",")}`,
    `longitude=${punti.map((p) => p.lon.toFixed(2)).join(",")}`,
    "minutely_15=precipitation",
    `forecast_minutely_15=${PASSI_IN_AVANTI * QUARTI_PER_PASSO + 1}`,
    "timeformat=unixtime",
    "timezone=GMT",
  ];
  return `https://api.open-meteo.com/v1/forecast?${parametri.join("&")}`;
}

/**
 * I fotogrammi in avanti dalla risposta: `[{ time, valori }]`, uno ogni
 * mezz'ora dopo il quarto in corso, `valori` in millimetri all'ora punto per
 * punto nell'ordine della griglia. Una risposta che non torna con la
 * griglia da' un elenco vuoto: meglio niente che una mappa sbagliata.
 */
export function fotogrammiInAvanti(risposta, griglia, adesso = Date.now()) {
  const elenco = Array.isArray(risposta) ? risposta : risposta ? [risposta] : [];
  const quanti = griglia?.punti?.length || 0;
  if (!quanti || elenco.length !== quanti) return [];
  const serie = elenco.map((voce) =>
    quartiDiPioggia(voce, adesso, PASSI_IN_AVANTI * QUARTI_PER_PASSO + 1),
  );
  const riferimento = serie[0];
  const fuori = [];
  for (let passo = 1; passo <= PASSI_IN_AVANTI; passo += 1) {
    const quarto = riferimento[passo * QUARTI_PER_PASSO];
    if (!quarto) break;
    const valori = serie.map((sua) => {
      const stesso = sua.find((q) => q.t === quarto.t);
      return stesso ? stesso.mm * 4 : 0;
    });
    fuori.push({ time: quarto.t, valori });
  }
  return fuori;
}

/* La scala del radar, la stessa della legenda: millimetri all'ora e colore.
 * Sotto il primo gradino non piove, e il colore sfuma nel nulla invece di
 * finire con uno scalino. */
const SCALA_IN_AVANTI = [
  [0.4, [161, 215, 255]],
  [1, [59, 139, 255]],
  [2.5, [29, 78, 216]],
  [5, [250, 204, 21]],
  [10, [249, 115, 22]],
  [25, [220, 38, 38]],
];
const SOGLIA_IN_AVANTI = 0.2;

/** Il colore di una pioggia in mm/h: `[r, g, b, a]`, `a` da 0 a 255. */
export function coloreDellaPioggia(mmOra) {
  const v = Number(mmOra);
  if (!Number.isFinite(v) || v <= SOGLIA_IN_AVANTI) return [0, 0, 0, 0];
  const pieno = 200;
  const [primoV, primoC] = SCALA_IN_AVANTI[0];
  if (v < primoV) {
    const quanto = (v - SOGLIA_IN_AVANTI) / (primoV - SOGLIA_IN_AVANTI);
    return [...primoC, Math.round(pieno * quanto)];
  }
  for (let i = 1; i < SCALA_IN_AVANTI.length; i += 1) {
    const [sopraV, sopraC] = SCALA_IN_AVANTI[i];
    if (v < sopraV) {
      const [sottoV, sottoC] = SCALA_IN_AVANTI[i - 1];
      const f = (v - sottoV) / (sopraV - sottoV);
      return [...sottoC.map((c, k) => Math.round(c + (sopraC[k] - c) * f)), pieno];
    }
  }
  return [...SCALA_IN_AVANTI[SCALA_IN_AVANTI.length - 1][1], pieno];
}

/**
 * L'immagine di un fotogramma: i valori della griglia sfumati fra un punto e
 * l'altro (`fitta` pixel per maglia) e poi colorati — si sfuma la pioggia,
 * non il colore, perche' fra il blu e il rosso c'e' il giallo e non il
 * viola. `{ larga, alta, dati }`, `dati` RGBA pronti per una tela.
 */
export function pixelInAvanti(fotogramma, griglia, fitta = 8) {
  const colonne = griglia?.colonne || 0;
  const righe = griglia?.righe || 0;
  const valori = fotogramma?.valori || [];
  if (colonne < 2 || righe < 2 || valori.length !== colonne * righe) return null;
  const larga = (colonne - 1) * fitta + 1;
  const alta = (righe - 1) * fitta + 1;
  const dati = new Uint8ClampedArray(larga * alta * 4);
  const valore = (r, c) => Number(valori[r * colonne + c]) || 0;
  for (let y = 0; y < alta; y += 1) {
    const gy = y / fitta;
    const r0 = Math.min(righe - 2, Math.floor(gy));
    const fy = gy - r0;
    for (let x = 0; x < larga; x += 1) {
      const gx = x / fitta;
      const c0 = Math.min(colonne - 2, Math.floor(gx));
      const fx = gx - c0;
      const v =
        valore(r0, c0) * (1 - fx) * (1 - fy) +
        valore(r0, c0 + 1) * fx * (1 - fy) +
        valore(r0 + 1, c0) * (1 - fx) * fy +
        valore(r0 + 1, c0 + 1) * fx * fy;
      const [rr, gg, bb, aa] = coloreDellaPioggia(v);
      const i = (y * larga + x) * 4;
      dati[i] = rr;
      dati[i + 1] = gg;
      dati[i + 2] = bb;
      dati[i + 3] = aa;
    }
  }
  return { larga, alta, dati };
}
