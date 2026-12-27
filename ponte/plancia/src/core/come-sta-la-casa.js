/* Come sta la casa, in una riga sotto il meteo (#356, #357).
 *
 * «Una barra sotto la parte meteo che mostra le indicazioni principali. Icona
 * + organico. Lampadina con luci accese. Tapparella con tapparelle aperte
 * ecc.»
 *
 * Il titolo della richiesta diceva «Raccolta Differenziata», ma il corpo
 * chiedeva un'altra cosa: non una scheda in piu', una RIGA. Chi passa davanti
 * alla plancia guarda il meteo e poi vuole sapere, senza toccare niente, se
 * stasera esce l'organico, se e' rimasta una luce accesa, se una finestra e'
 * aperta. Le tessere lo dicono gia', ma una tessera occupa mezzo schermo e va
 * cercata: qui bastano una pastiglia e due parole.
 *
 * Questo modulo non legge nessuna entita'. Le tessere della Home hanno gia'
 * fatto quel lavoro — quali luci esistono, quali sono accese, quando passa il
 * ritiro — e rifarlo qui vorrebbe dire due conti sugli stessi stati, che prima
 * o poi non tornano uguali. Entrano i modelli delle tessere cosi' come sono,
 * esce l'elenco delle pastiglie da mostrare; le parole per dirle stanno nella
 * sezione, come in tutto il nucleo.
 *
 * La posta (#357) e' l'unica voce che non viene da una tessera: e' un contatto
 * sulla cassetta, e nessun'altra parte della plancia lo guarda. Nemmeno qui lo
 * si legge — arriva gia' letto — ma qui sta la regola che conta: «deve restare
 * visibile finche' uno non l'ha vista». Un lampo di due secondi mentre non si
 * guarda non serve a niente.
 */
import { eSoloRinato } from "./citofono-e-posta.js";
import { inMillimetri, stapiovendo } from "./pioggia-caduta.js";

const pulito = (valore) => String(valore ?? "").trim();

/* Le voci della barra, nell'ordine in cui si vedono.
 *
 * Prima quello che e' successo — la posta e' arrivata, il ritiro e' domani,
 * l'antifurto sta suonando — poi quello che e' rimasto acceso. Chi passa
 * davanti alla plancia legge da sinistra, e la prima pastiglia e' la notizia.
 *
 * `tessera` e' la chiave del modello della Home da cui la voce prende il suo
 * conto, ed e' anche la tessera che si apre toccando la pastiglia. La posta
 * non ne ha una: e' roba sua.
 */
export const VOCI_DELLA_BARRA = Object.freeze([
  Object.freeze({ chiave: "posta", tessera: "" }),
  Object.freeze({ chiave: "rifiuti", tessera: "rifiuti" }),
  Object.freeze({ chiave: "sicurezza", tessera: "sicurezza" }),
  /* Le porte e i varchi aperti, subito dopo l'antifurto (#482).
   *
   * «Sotto al meteo non appare l'allert dei varchi aperti. Ho finestre aperte
   * ma non vengono conteggiate. Nella card varchi tutto regolare.» La card era
   * regolare davvero: la fascia queste due voci non le aveva mai avute, quindi
   * non c'era un conto sbagliato da correggere ma una pastiglia da fare.
   *
   * Stanno prima delle luci e non dopo, perche' un varco aperto e' una
   * notizia, non una cosa rimasta accesa: e' la stessa ragione per cui le loro
   * tessere diventano rosse mentre quella delle luci resta gialla. E stanno
   * dopo l'antifurto, che e' la notizia piu' grossa delle tre.
   *
   * Porte e finestre, ognuna la sua (#162).
   *
   * «“Varchi aperti” somma insieme contatti di porte e finestre.» Era una
   * pastiglia sola per due domande diverse: la porta di casa aperta si va a
   * chiudere adesso, la finestra del bagno magari e' aperta apposta. Adesso
   * sono due, e contano solo i contatti sull'anta. Le conta la tessera dei
   * Varchi, che sa di ogni contatto se e' una porta o una finestra; le
   * finestre prendono anche i contatti scritti nelle righe delle Finestre. */
  Object.freeze({ chiave: "porteAperte", tessera: "varchi" }),
  Object.freeze({ chiave: "finestreAperte", tessera: "varchi" }),
  /* E le serrature, con la parola loro (#162).
   *
   * Questa pastiglia c'era e diceva «porte aperte»: contava le serrature
   * sbloccate della tessera Apri porte. «Unlocked significa solo serratura non
   * chiusa a chiave, non porta fisicamente aperta.» Il fatto resta — uscendo
   * di casa si vuole saperlo, e dall'elenco si chiude a chiave — ma si dice
   * per quello che e'. La chiave resta «porte»: chi l'aveva spenta la ritrova
   * spenta. */
  Object.freeze({ chiave: "porte", tessera: "porte" }),
  /* Le stampanti, quando hanno qualcosa da dire (#469, e poi la domanda di
   * chi le usa: «sulla sezione stampanti riesce a mettere i 4 colori? che
   * poi va sulla home sotto il meteo quando c'e' un sottosoglia?»). I colori
   * la sezione li aveva; la fascia una voce no. Una cartuccia agli sgoccioli
   * o una stampante ferma e' una notizia come una finestra aperta — si viene
   * a sapere prima di mandare in stampa — e sta qui, fra le notizie, non fra
   * le cose rimaste accese. */
  Object.freeze({ chiave: "stampanti", tessera: "stampanti" }),
  /* Gli aggiornamenti che aspettano (#108).
   *
   * «Magari potrebbe accendere in home in alto direttamente, magari nella
   * barra sotto il meteo?» La tessera c'era gia' e compare solo quando c'e'
   * qualcosa da fare; quello che mancava e' che la stessa notizia si vedesse
   * senza scorrere.
   *
   * Sta qui, in fondo alle notizie e prima delle cose rimaste accese, perche'
   * un aggiornamento in attesa e' qualcosa che e' successo — come una cartuccia
   * agli sgoccioli — e non uno stato della casa come le luci. Ma e' l'ultima
   * delle notizie, e non e' un dettaglio: l'antifurto, una finestra aperta e
   * una stampante ferma si guardano adesso, un aggiornamento si fa con calma.
   *
   * Rossa non diventa mai: nella tessera e' ambra apposta, e due colori diversi
   * per lo stesso fatto sarebbero due fatti. */
  Object.freeze({ chiave: "aggiornamenti", tessera: "aggiornamenti" }),
  Object.freeze({ chiave: "luci", tessera: "luci" }),
  Object.freeze({ chiave: "tapparelle", tessera: "tapparelle" }),
  Object.freeze({ chiave: "clima", tessera: "clima" }),
  Object.freeze({ chiave: "prese", tessera: "prese" }),
  Object.freeze({ chiave: "media", tessera: "media" }),
  /* La presenza (#73): «si potrebbe una pastiglia sotto al meteo?», chiesto
   * dalla sezione Presenza.
   *
   * Sta qui e non fra le notizie di sopra per la stessa ragione per cui la sua
   * tessera non si accende mai: qualcuno in casa non e' un allarme, e' la
   * normalita'. E' uno stato della casa come le luci accese e le tapparelle
   * alzate, e si legge dove si leggono quelli — non dove si legge che
   * l'antifurto sta suonando. */
  Object.freeze({ chiave: "presenza", tessera: "presenza" }),
  /* Le due misure stanno in fondo, e non e' un dettaglio (#461).
   *
   * «Sarebbe possibile inserire temperatura e umidita' di sensori personali?
   * Io ho un sensore esterno all'abitazione con cui mi regolo con i clima
   * interni.» Sono due letture, non due notizie: non succedono, ci sono
   * sempre. Chi legge la fascia da sinistra deve trovare per prima la cosa
   * che e' successa — la posta, il ritiro, l'antifurto — e queste due dopo,
   * dove si guardano quando si vogliono. Aprono la tessera Temperature, che
   * e' dove la stessa domanda ha la risposta lunga. */
  Object.freeze({ chiave: "temperatura", tessera: "temperatura" }),
  Object.freeze({ chiave: "umidita", tessera: "temperatura" }),
  /* E la pioggia, per chi ha una stazione meteo (#478).
   *
   * «Sarebbe utile vedere il rain rate e la pioggia caduta nella giornata.»
   * Sono due letture come le altre due, e stanno nello stesso posto: sotto il
   * meteo, che e' dove uno le cerca. Una tessera non ce l'hanno — la pioggia
   * caduta non e' una sezione — quindi la pastiglia si guarda e basta. */
  Object.freeze({ chiave: "pioggia", tessera: "" }),
  Object.freeze({ chiave: "pioggiaOggi", tessera: "" }),
]);

/* Le tessere da cui la barra legge: quasi sempre la voce e la sua tessera
 * hanno lo stesso nome, ma le porte e le finestre aperte vengono dai Varchi. */
const NOTE = new Set(
  VOCI_DELLA_BARRA.flatMap((voce) => [voce.chiave, voce.tessera]).filter(Boolean),
);

/* Ogni pastiglia porta la tinta della SUA tessera: sono la stessa notizia detta
 * due volte, una in breve e una per esteso, e due colori diversi per lo stesso
 * fatto sono due fatti. La posta una tessera non ce l'ha — nasce da un
 * contatto, non da una sezione — e tiene il blu degli avvisi. */
export const TINTA_POSTA = "#2563eb";

/* Le due misure una tessera ce l'hanno — Temperature — ma la sua tinta parla
 * delle stanze di casa, e queste due parlano di un sensore scelto a mano, che
 * spesso e' fuori. Portano il colore della cosa che misurano: il caldo e
 * l'acqua. */
export const TINTA_TEMPERATURA = "#f97316";
export const TINTA_UMIDITA = "#0ea5e9";
/* La pioggia e' l'acqua che cade: il blu dell'umidita' sarebbe la stessa cosa
 * detta due volte, e queste due pastiglie stanno accanto a quella. */
export const TINTA_PIOGGIA = "#4f46e5";

/* Le caselle della barra che vogliono un'entita', col nome che portano addosso
 * nell'editor (#131).
 *
 * «Non riesco a configurare un sensore pioggia che mi allerta quando fuori
 * piove.» La casella c'era — sta qui sotto, penultima — e chi la cercava
 * scrivendo «pioggia» nella ricerca del Config si sentiva rispondere «Nessuna
 * configurazione contiene questa parola». E' la stessa storia della ventola,
 * raccontata in cima a `le-caselle-del-config.js`: la ricerca cammina sui
 * valori salvati, una casella mai riempita un valore non ce l'ha, e «non
 * trovo» si legge in un modo solo — quella cosa non si puo' fare.
 *
 * Il nome sta qui e non nella sezione perche' lo leggono in due: la sezione,
 * che disegna la casella, e la ricerca, che deve saperla nominare anche
 * quando quella casella non e' mai stata aperta. Ribatterlo di la' vorrebbe
 * dire due nomi per la stessa casella, e il giorno che uno dei due cambia la
 * ricerca manda dove non c'e' piu' niente — che fa piu' danno di una ricerca
 * che non trova.
 *
 * `esempio` e' il grigino dentro la casella vuota. Vale la pena averlo qui
 * accanto al nome: e' la seconda meta' della stessa risposta — come si chiama
 * quella casella, e che faccia ha l'entita' che ci va dentro.
 */
export const LE_CASELLE_DELLA_BARRA = Object.freeze([
  Object.freeze({
    chiave: "posta",
    it: "Sensore della cassetta della posta",
    en: "Mailbox contact sensor",
    esempio: "binary_sensor.cassetta_posta",
  }),
  Object.freeze({
    chiave: "temperatura",
    it: "Sensore della temperatura",
    en: "Temperature sensor",
    esempio: "sensor.temperatura_esterna",
  }),
  Object.freeze({
    chiave: "umidita",
    it: "Sensore dell'umidità",
    en: "Humidity sensor",
    esempio: "sensor.umidita_esterna",
  }),
  Object.freeze({
    chiave: "pioggia",
    it: "Intensità della pioggia",
    en: "Rain rate",
    esempio: "sensor.stazione_rain_rate",
  }),
  Object.freeze({
    chiave: "pioggiaOggi",
    it: "Pioggia caduta oggi",
    en: "Rain fallen today",
    esempio: "sensor.stazione_pioggia_giornaliera",
  }),
]);

/* Come si chiama il riquadro che le contiene: e' la strada che la ricerca
 * mostra sotto il nome della casella, ed e' anche il titolo che la sezione
 * scrive in cima al pannello. Uno solo, come i nomi qui sopra.
 *
 * La coppia sta dentro un array e non in `{ it, en }` perche' e' cosi' che
 * l'estrattore del corpus riconosce una tabella tenuta a chiave — la stessa
 * forma di `IL_RAFFREDDAMENTO`, per lo stesso motivo. Scritta nell'altro modo
 * finiva fuori dal corpus, e la mezza frase inglese restava nei cataloghi
 * senza che nessuno la reclamasse. */
export const IL_RIQUADRO_DELLA_BARRA = Object.freeze({
  barra: ["Barra sotto il meteo", "Bar under the weather"],
});

/** I due pezzi, per chi ne vuole uno solo senza contare le caselle. */
export const [IL_RIQUADRO_IN_ITALIANO, IL_RIQUADRO_IN_INGLESE] = IL_RIQUADRO_DELLA_BARRA.barra;

/* ── le pastiglie scelte a mano (#7) ─────────────────────────────────────── */

/* «Avere la possibilita' di aggiungere nella sezione sotto al meteo le info di
 * entita' personalizzate, magari scegliere se visualizzare in base allo stato.
 * Esempio: quando la modalita' vacanze e' attiva lo mostra altrimenti no.»
 *
 * Le quattro misure di sopra sono la stessa idea gia' fatta, ma con le
 * domande scelte da noi: il caldo, l'acqua, la pioggia. Questa e' la stessa
 * cosa senza il nostro elenco — l'entita' la sceglie chi abita la casa, e con
 * lei il nome, il segno e il colore.
 *
 * La condizione e' la meta' che conta davvero. Una fascia che porta sempre
 * tutto non e' una fascia, e' un elenco: la regola di tutta la barra e' che
 * si vede quello che ha qualcosa da dire adesso. Un'entita' scelta a mano non
 * sa dirlo da se' — un numero c'e' sempre — quindi lo dice un'altra entita',
 * che e' esattamente come uno ragiona: «questa mi serve quando siamo via».
 */

/* Quante se ne possono aggiungere. Non e' un limite tecnico ma la larghezza
 * di uno schermo: la fascia scorre, ma una fila infinita di pastiglie fa
 * perdere le prime, che sono quelle che la casa annuncia da se'. */
export const QUANTE_MIE = 6;

/* Il colore di serie: il viola non e' di nessuna tessera, e una pastiglia
 * scelta a mano non deve sembrare il riassunto di una sezione che non c'e'. */
export const TINTA_MIA = "#7c3aed";

/* Il segno di serie, quando ne' la configurazione ne' Home Assistant ne danno
 * uno: la stella e' quella che il motore delle icone mette da se' a un'azione
 * senza disegno, e vuol dire quello che deve dire — una cosa messa li' da chi
 * abita la casa. */
export const SEGNO_MIO = "mdi:star";

/* Con la condizione e senza stato vale «on»: e' quello che dice un
 * interruttore acceso, cioe' il caso dell'esempio. */
export const STATO_DI_SERIE = "on";

function normalizzaLaMia(voce) {
  const dato = voce && typeof voce === "object" && !Array.isArray(voce) ? voce : {};
  const quando = pulito(dato.quando);
  return {
    entity: pulito(dato.entity),
    nome: pulito(dato.nome),
    icona: pulito(dato.icona),
    tinta: pulito(dato.tinta),
    quando,
    /* Senza condizione lo stato non vuol dire niente e non si tiene: una
     * casella piena che non decide niente e' una casella che promette. */
    stato: quando ? pulito(dato.stato) || STATO_DI_SERIE : "",
  };
}

/** Le pastiglie scelte a mano, ripulite: al massimo `QUANTE_MIE`, senza doppie. */
export function normalizzaLeMie(salvate) {
  const elenco = Array.isArray(salvate) ? salvate : [];
  const fuori = [];
  const gia = new Set();
  for (const voce of elenco) {
    if (fuori.length >= QUANTE_MIE) break;
    const mia = normalizzaLaMia(voce);
    /* Due righe sulla stessa entita' sono la stessa pastiglia disegnata due
     * volte, ed e' la ragione per cui l'entita' fa da nome: chi disegna le
     * riconosce da li'. Le righe ancora vuote passano tutte — sono quelle
     * appena aggiunte, che l'entita' non ce l'hanno ancora. */
    if (mia.entity) {
      if (gia.has(mia.entity)) continue;
      gia.add(mia.entity);
    }
    fuori.push(mia);
  }
  return fuori;
}

/**
 * Se una pastiglia scelta a mano si vede adesso.
 *
 * Senza condizione si vede sempre. Con la condizione si vede quando la voce
 * che decide sta in quello stato, detto come lo dice Home Assistant e senza
 * badare alle maiuscole: chi scrive `ON` nella casella intende `on`.
 *
 * Una condizione che non si riesce a leggere — l'entita' non c'e', non
 * risponde — vale NO. Se non si sa se siamo in vacanza, la pastiglia delle
 * vacanze non si mostra: mostrarla per scrupolo vorrebbe dire dire una cosa
 * che non si sa.
 */
export function laMiaSiVede(mia, letta) {
  const quando = pulito(mia?.quando);
  if (!quando) return true;
  const adesso = pulito(letta?.condizione);
  if (!adesso) return false;
  return adesso.toLowerCase() === pulito(mia?.stato).toLowerCase();
}

/* Le voci che non vengono da una tessera ma da un sensore scelto: quale
 * disegno portano e di che colore. Il valore lo legge la sezione — questo
 * modulo non guarda nessuna entita' — e arriva gia' letto, come la posta. */
const MISURE = Object.freeze({
  temperatura: Object.freeze({ icona: "🌡️", mdi: "mdi:thermometer", tinta: TINTA_TEMPERATURA }),
  umidita: Object.freeze({ icona: "💧", mdi: "mdi:water-percent", tinta: TINTA_UMIDITA }),
  pioggia: Object.freeze({ icona: "🌧️", mdi: "mdi:weather-pouring", tinta: TINTA_PIOGGIA }),
  pioggiaOggi: Object.freeze({ icona: "☔", mdi: "mdi:weather-rainy", tinta: TINTA_PIOGGIA }),
});

/* Quante ne sono accese, aperte, in funzione.
 *
 * Il conto lo ha gia' fatto la tessera: le luci accese stanno in `on`, le
 * aperture in `open`, le casse che suonano in `suonano`. Qui si legge quel
 * campo e basta — rifiltrare le righe vorrebbe dire scrivere una seconda volta
 * la regola di cosa conta come «accesa», e due regole sulla stessa cosa
 * divergono al primo caso strano: una presa che non risponde, una tapparella
 * socchiusa che in casa conta chiusa.
 */
const ACCESE = Object.freeze({
  luci: "on",
  /* I motori su, e nient'altro (#162): le ante aperte stanno nella pastiglia
   * delle finestre. */
  tapparelle: "alzate",
  clima: "on",
  prese: "on",
  media: "suonano",
  /* Le voci dei passaggi (#482). Anche loro portano le righe aperte nel
   * modello, e anche qui vale la regola di sopra: si legge il campo, non si
   * rifiltrano le righe. Le serrature sbloccate stanno in `open` della
   * tessera Apri porte; le porte aperte in un campo della tessera Varchi. Le
   * finestre aperte hanno due tessere da cui venire, e si leggono in
   * `finestreAperteDellaCasa`. */
  porte: "open",
  porteAperte: "porteAperte",
  /* I posti occupati, che la tessera ha gia' contato: una stanza con tre
   * rilevatori resta una stanza, e rifare quel raggruppamento qui vorrebbe
   * dire due regole su cosa e' «un posto».
   *
   * Sono NOMI di stanze, non righe con un'entita' dentro. Un elenco ce l'hanno
   * lo stesso — «quali due?» e' la domanda che si fa toccando «2 stanze
   * occupate» — ma senza il tasto: una stanza non si spegne. */
  presenza: "occupate",
});

/* Da quale voce di prima prende la scelta una voce nuova. */
const EREDITATE = Object.freeze({ porteAperte: "varchi", finestreAperte: "varchi" });

/* La tinta delle due pastiglie dei contatti: il rosso della tessera dei Varchi
 * quando qualcosa e' aperto, che e' l'unico caso in cui queste pastiglie
 * esistono. Serve quando la tessera dei Varchi non c'e' — una casa coi soli
 * contatti delle Finestre — e il colore da prendere non e' di nessuno. */
export const TINTA_APERTA = "#dc2626";

/**
 * Le finestre aperte, dalle due tessere che le conoscono (#162).
 *
 * La tessera dei Varchi sa di ogni contatto se e' una porta o una finestra;
 * quella delle Finestre ha i contatti scritti nella casella dell'anta, che
 * nei Varchi possono non esserci — chi ha dichiarato i suoi varchi a mano non
 * e' obbligato a ripeterli. Si mettono insieme contandoli una volta sola, e
 * un contatto che nei Varchi qualcuno ha chiamato porta resta una porta.
 */
export function finestreAperteDellaCasa(varchi, finestre) {
  const porte = new Set(
    (Array.isArray(varchi?.porteAperte) ? varchi.porteAperte : []).map((voce) =>
      pulito(voce?.entity),
    ),
  );
  const viste = new Set();
  const fuori = [];
  for (const voce of [
    ...(Array.isArray(varchi?.finestreAperte) ? varchi.finestreAperte : []),
    ...(Array.isArray(finestre?.contattiAperti) ? finestre.contattiAperti : []),
  ]) {
    const entity = pulito(voce?.entity);
    if (!entity || porte.has(entity) || viste.has(entity)) continue;
    viste.add(entity);
    fuori.push({ entity, name: pulito(voce?.name) });
  }
  return fuori;
}

/** La configurazione della barra, ripulita: quali voci si vedono e la cassetta. */
export function normalizzaBarra(salvato) {
  const dato = salvato && typeof salvato === "object" && !Array.isArray(salvato) ? salvato : {};
  const scelte = dato.voci && typeof dato.voci === "object" ? dato.voci : {};
  const voci = {};
  /* Di serie ci sono tutte: una voce che non ha niente da dire non si vede
   * comunque, quindi partire con tutte accese non riempie niente di inutile e
   * fa trovare la barra gia' fatta a chi non apre mai la configurazione.
   *
   * Le due voci nate dai Varchi (#162) ereditano la scelta di quella: chi
   * aveva spento «Varchi» non voleva i contatti nella fascia, e non deve
   * ritrovarseli in due pastiglie invece che in una. */
  for (const voce of VOCI_DELLA_BARRA) {
    const scelta = scelte[voce.chiave] ?? scelte[EREDITATE[voce.chiave]];
    voci[voce.chiave] = scelta !== false;
  }
  return {
    voci,
    posta: pulito(dato.posta),
    /* I due sensori scelti a mano. Vuoti di serie: una misura che nessuno ha
     * indicato non si indovina, e senza la pastiglia non c'e'. */
    temperatura: pulito(dato.temperatura),
    umidita: pulito(dato.umidita),
    /* I due della pioggia (#478): quanto sta venendo giu' adesso e quanto ne
     * e' caduta oggi. Sono gli stessi che legge l'irrigazione, e si scrivono
     * qui una volta sola: chiederli due volte vorrebbe dire due caselle che
     * possono discordare sulla stessa stazione meteo. */
    pioggia: pulito(dato.pioggia),
    pioggiaOggi: pulito(dato.pioggiaOggi),
    /* L'ora da cui la pastiglia dei rifiuti guarda a domani (#565). Vuota di
     * serie: la fascia resta quella di prima per chi non ha chiesto niente. */
    rifiutiDalleOre: normalizzaOraDelRitiro(dato.rifiutiDalleOre),
    /* Le pastiglie scelte a mano (#7). Vuote di serie, come le misure: una
     * fascia che nessuno ha toccato resta quella che era. */
    mie: normalizzaLeMie(dato.mie),
  };
}

/* I ritiri che riguardano adesso: oggi o domani, non fra sei giorni.
 *
 * Sono i due momenti in cui la risposta serve — stasera metto fuori qualcosa,
 * o domattina — ed e' la stessa soglia con cui si accende la tessera dei
 * rifiuti.
 *
 * TUTTI quelli del giorno piu' vicino, non il primo che capita: «sotto il meteo
 * esce sempre solo il primo rifiuto, quindi se c'e' vetro e organico esce solo
 * vetro» (#567). Chi stasera deve mettere fuori due bidoni deve vederli tutti e
 * due — sapere di uno solo e' peggio che non sapere niente, perche' si esce con
 * la sensazione di aver fatto.
 *
 * Il giorno piu' vicino e basta, pero': se oggi c'e' qualcosa, domani non e'
 * ancora una notizia. Cosi' la fascia porta i bidoni di UNA uscita, che e' il
 * numero che sta in mano a chi scende le scale. */
const QUANDO_VICINO = Object.freeze(["oggi", "domani"]);

/* Dopo l'ora scelta la giornata, per la fascia, e' finita (#565).
 *
 * «Preferirei che la pillola sotto la barra del meteo mostrasse i rifiuti che
 * devo uscire la sera, non quelli che passano a ritirare il giorno stesso» —
 * e poi, da un'altra persona: «magari si potrebbe far vedere l'odierno fino a
 * una certa ora, dopo di che si passa alla visualizzazione del giorno dopo».
 *
 * Il bidone si mette fuori la sera prima. Un ritiro delle sette di mattina,
 * alle otto di sera non e' piu' una notizia: e' una cosa gia' successa, e la
 * pastiglia che la ripete fa credere che ci sia ancora qualcosa da fare. Ma la
 * stessa pastiglia, alle sei di mattina, e' l'ultimo avviso utile a chi il
 * bidone non l'ha messo fuori: percio' non si sostituisce un giorno con
 * l'altro, si dichiara a che ora quella giornata e' finita.
 *
 * E dopo quell'ora si guarda SOLO a domani: se domani non passa nessuno, non
 * c'e' nessuna pastiglia. Tornare a quella di oggi sarebbe rimettere in mano a
 * chi legge la cosa gia' fatta, che e' esattamente quello che si voleva
 * togliere.
 *
 * Vuoto vuol dire «come e' sempre stato»: chi la configurazione non l'apre non
 * si trova la fascia cambiata sotto il naso. */
const QUANDO_DOPO = Object.freeze(["domani"]);

export function normalizzaOraDelRitiro(valore) {
  const testo = pulito(valore);
  if (!testo) return "";
  const numero = Number(testo);
  if (!Number.isInteger(numero) || numero < 0 || numero > 23) return "";
  return String(numero);
}

/** I giorni a cui guardare adesso, data l'ora del passaggio. */
export function giorniDelRitiro(oraDelPassaggio, adesso = new Date()) {
  const ora = normalizzaOraDelRitiro(oraDelPassaggio);
  if (!ora) return QUANDO_VICINO;
  const istante = adesso instanceof Date && !Number.isNaN(adesso.getTime()) ? adesso : new Date();
  return istante.getHours() >= Number(ora) ? QUANDO_DOPO : QUANDO_VICINO;
}

function ritiriVicini(modello, giorni = QUANDO_VICINO) {
  const righe = Array.isArray(modello?.rows) ? modello.rows : [];
  for (const quando of giorni) {
    const dellaGiornata = righe.filter((riga) => riga?.quando === quando);
    if (dellaGiornata.length) return dellaGiornata;
  }
  return [];
}

/**
 * Le pastiglie da mostrare, in ordine.
 *
 * `modelli` sono i modelli delle tessere della Home, quelli veri, prima che le
 * preferenze ne nascondano qualcuna: chi nasconde la tessera delle luci perche'
 * gli basta la riga non deve perdere anche la riga.
 *
 * Esce solo quello che ha qualcosa da dire: zero luci accese, nessuna
 * pastiglia. Una barra che dice «0 luci accese» occupa spazio per non dire
 * niente.
 */
/* Le pastiglie scelte a mano (#7), pronte da infilare nella fascia.
 *
 * Stanno fra gli stati della casa e le misure: dopo le luci accese, le prese e
 * la presenza, e prima della temperatura e della pioggia. Erano in fondo a
 * tutto, dietro alle misure, e non era il posto giusto — «anche la 7 va li'»,
 * dove stanno le cose accese. Ha ragione: una lettura che uno ha scelto
 * apposta la sta cercando, e quelle quattro misure sono lo sfondo su cui si
 * guarda la casa, non la notizia. Davanti restano comunque le notizie che la
 * fascia annuncia da se'.
 *
 * Le entita' le legge la sezione, come tutto qui dentro: arrivano gia' letti
 * sia il valore sia com'e' adesso la voce che decide. La regola di QUANDO si
 * vede pero' sta qui, dove si prova senza un documento. */
function lePastiglieMie(config, mie) {
  const fuori = [];
  for (const mia of config.mie) {
    if (!mia.entity) continue;
    const letta = mie?.[mia.entity];
    if (!laMiaSiVede(mia, letta)) continue;
    /* `?? NaN` non e' uno scrupolo: una lettura che non c'e' arriva `null`, e
     * `Number(null)` fa ZERO. Senza questo, un'entita' che non risponde
     * scriverebbe «0» in fascia, che e' la cosa peggiore fra le tre — non dire
     * niente, dire che non si sa, dire un numero falso. */
    const numero = Number(letta?.valore ?? NaN);
    const testo = pulito(letta?.testo);
    /* Un'entita' che non risponde non scrive «—»: la pastiglia non c'e', come
     * per tutte le altre voci che non hanno niente da dire. */
    if (!Number.isFinite(numero) && !testo) continue;
    /* Il segno puo' essere un disegno del catalogo o un'emoji, e sono due
     * caselle diverse per chi disegna. Quello scritto nella configurazione
     * vince su quello che dichiara Home Assistant, che vince sulla stella. */
    const segno = pulito(mia.icona) || pulito(letta?.icona) || SEGNO_MIO;
    const disegnato = /^mdi:/i.test(segno);
    fuori.push({
      chiave: "mia",
      /* Una pastiglia per entita', quindi la chiave non basta a dire quale:
       * chi disegna le riconosce da `id`, e due «mia» con lo stesso id
       * sarebbero la stessa pastiglia disegnata due volte. */
      id: `mia:${mia.entity}`,
      /* L'entita' viaggia con la pastiglia: toccandola si apre la sua scheda
       * di Home Assistant, che e' dove quella lettura ha la storia lunga. */
      entity: mia.entity,
      tessera: "",
      icona: disegnato ? "" : segno,
      mdi: disegnato ? segno : "",
      tinta: pulito(mia.tinta) || TINTA_MIA,
      valore: Number.isFinite(numero) ? numero : null,
      /* Un numero si scrive come numero, tutto il resto com'e' scritto: la
       * parola gia' tradotta la porta la sezione, che e' quella che ha la
       * tabella delle parole di Home Assistant. */
      testo,
      unita: pulito(letta?.unita),
      nome: pulito(mia.nome) || pulito(letta?.nome) || mia.entity,
    });
  }
  return fuori;
}

export function pastiglieDellaCasa(modelli, { barra, posta, misure, mie, adesso } = {}) {
  const config = normalizzaBarra(barra);
  const giorni = giorniDelRitiro(config.rifiutiDalleOre, adesso);
  const perChiave = new Map(
    (Array.isArray(modelli) ? modelli : [])
      .filter((modello) => modello && NOTE.has(pulito(modello.key)))
      .map((modello) => [pulito(modello.key), modello]),
  );
  const fuori = [];
  /* Le tue si infilano quando si arriva alla prima misura, cioe' subito dopo
   * gli stati della casa. Il posto sta qui e non in `VOCI_DELLA_BARRA` perche'
   * non sono UNA voce: sono quante ne hai messe, e l'elenco di sopra dice
   * quali voci esistono, non quante pastiglie escono. */
  let mieFatte = false;
  for (const voce of VOCI_DELLA_BARRA) {
    if (MISURE[voce.chiave] && !mieFatte) {
      mieFatte = true;
      fuori.push(...lePastiglieMie(config, mie));
    }
    if (!config.voci[voce.chiave]) continue;
    if (voce.chiave === "posta") {
      if (posta?.arrivata)
        fuori.push({
          chiave: "posta",
          icona: "📬",
          mdi: "mdi:email",
          tinta: TINTA_POSTA,
          avviso: true,
        });
      continue;
    }
    const misura = MISURE[voce.chiave];
    if (misura) {
      const letta = misure?.[voce.chiave];
      /* Un sensore che non risponde non scrive «—»: la pastiglia non c'e', come
       * per tutte le altre voci che non hanno niente da dire. */
      if (!Number.isFinite(Number(letta?.valore))) continue;
      /* La pioggia solo quando piove (#184). «Non è possibile far attivare la
       * pioggia solo quando effettivamente la misuri, anziché sia sempre
       * presente?» Fino a qui la pioggia si trattava come la temperatura —
       * un numero c'e', la pastiglia pure — e sotto il meteo restava scritto
       * «0,0 mm/h» tutto l'anno. Adesso compare da quando piove davvero, con
       * la stessa soglia con cui l'irrigazione salta il giro
       * (`pioggia-caduta.js`), e quella di oggi da quando e' caduto qualcosa.
       * Le unita' si convertono prima di giudicare: 0,01 pollici sono piu' di
       * zero. */
      if (voce.chiave === "pioggia" && !stapiovendo(inMillimetri(letta.valore, letta.unita)))
        continue;
      if (voce.chiave === "pioggiaOggi" && !(inMillimetri(letta.valore, letta.unita) > 0)) continue;
      fuori.push({
        chiave: voce.chiave,
        tessera: voce.tessera,
        icona: misura.icona,
        mdi: misura.mdi,
        tinta: misura.tinta,
        valore: Number(letta.valore),
        unita: pulito(letta.unita),
        nome: pulito(letta.nome),
      });
      continue;
    }
    if (voce.chiave === "finestreAperte") {
      /* Due tessere, una pastiglia (#162): vedi `finestreAperteDellaCasa`. */
      const varchi = perChiave.get("varchi");
      const righe = finestreAperteDellaCasa(varchi, perChiave.get("tapparelle"));
      if (!righe.length) continue;
      fuori.push({
        chiave: voce.chiave,
        tessera: varchi ? voce.tessera : "tapparelle",
        icona: "🪟",
        tinta: pulito(varchi?.accent) || TINTA_APERTA,
        conto: righe.length,
        voci: righe.filter((riga) => riga.name || riga.entity),
      });
      continue;
    }
    const modello = perChiave.get(voce.tessera || voce.chiave);
    if (!modello) continue;
    if (voce.chiave === "rifiuti") {
      /* Due righe che sulla fascia si **leggono uguali** sono un bidone solo.
       *
       * La pastiglia porta tre cose: il segno, il nome e il giorno. Se quelle
       * tre tornano uguali, la seconda non aggiunge niente — dice due volte la
       * stessa cosa («Indicazione rifiuti sulla pastiglia doppia»: «Vetro
       * OGGI» e «Vetro OGGI»), e lo fa prendendo il posto della notizia che
       * stava accanto.
       *
       * Non si tocca la configurazione di nessuno: chi ha due sensori per lo
       * stesso bidone li tiene, e nell'elenco della tessera ci sono tutti e
       * due col loro nome. Qui si toglie la pastiglia doppia, che e' una cosa
       * scritta, non una cosa configurata. */
      const giaScritte = new Set();
      for (const riga of ritiriVicini(modello, giorni)) {
        const comeSiLegge = [
          pulito(riga.glyph),
          pulito(riga.name).toLowerCase(),
          pulito(riga.quando),
        ].join("|");
        if (giaScritte.has(comeSiLegge)) continue;
        giaScritte.add(comeSiLegge);
        fuori.push({
          chiave: "rifiuti",
          /* Una pastiglia per bidone, quindi la chiave non basta piu' a dire
           * quale: chi disegna riconosce le pastiglie da `id`, e due «rifiuti»
           * con lo stesso id sarebbero la stessa pastiglia disegnata due volte. */
          id: `rifiuti:${pulito(riga.entity) || pulito(riga.name) || pulito(riga.glyph)}`,
          tessera: voce.tessera,
          icona: pulito(riga.glyph) || pulito(modello.icon) || "♻️",
          tinta: pulito(modello.accent),
          quando: riga.quando,
          nome: pulito(riga.name),
        });
      }
      continue;
    }
    if (voce.chiave === "sicurezza") {
      /* Disinserito non e' una notizia: la pastiglia dice che l'antifurto e'
       * inserito, o che sta suonando. */
      if (!modello.armed && !modello.triggered) continue;
      fuori.push({
        chiave: "sicurezza",
        tessera: voce.tessera,
        icona: pulito(modello.icon) || "🛡️",
        tinta: pulito(modello.accent),
        valore: pulito(modello.value),
        avviso: Boolean(modello.triggered),
      });
      continue;
    }
    if (voce.chiave === "stampanti") {
      /* Il conto lo ha fatto la tessera — quante hanno qualcosa da dire: ferme,
       * o con una cartuccia agli sgoccioli — e qui si legge: la soglia sta in
       * un posto solo (`stampanti-model.js`). Con niente da dire, niente
       * pastiglia: «3 stampanti pronte» occupa spazio per non dire niente.
       * Un elenco non ce l'ha: toccandola si apre la tessera, che le racconta
       * una per una con le sue barre. */
      const conto = Number(modello.daDire) || 0;
      if (conto < 1) continue;
      fuori.push({
        chiave: "stampanti",
        tessera: voce.tessera,
        icona: pulito(modello.icon),
        tinta: pulito(modello.accent),
        conto,
        /* Ferma e' rosso, come l'antifurto che suona: e' la stampante che non
         * stampa. L'inchiostro che finisce si dice col colore della tessera. */
        avviso: (Number(modello.ferme) || 0) > 0,
      });
      continue;
    }
    if (voce.chiave === "aggiornamenti") {
      /* Il conto e' quello che la tessera ha gia' fatto. Non si rifiltra qui:
       * chi ha messo un aggiornamento fuori dalla tessera lo ha messo fuori da
       * quella notizia, e la pastiglia e' la stessa notizia detta in breve.
       *
       * La tessera nasce solo quando c'e' qualcosa da fare, quindi arrivare
       * qui vuol dire gia' «almeno uno» — ma il conto si guarda lo stesso:
       * una pastiglia che dicesse zero sarebbe un posto occupato per dire che
       * non e' successo niente. */
      const righe = Array.isArray(modello.aggiornamenti) ? modello.aggiornamenti : [];
      const conto = righe.length || Number(modello.value) || 0;
      /* E il riavvio che Home Assistant aspetta per finire un aggiornamento
       * gia' installato: anche senza niente da installare la pastiglia resta,
       * e dice quello. */
      const riavvio = modello.riavvio?.serve === true;
      if (conto < 1 && !riavvio) continue;
      fuori.push({
        chiave: "aggiornamenti",
        tessera: voce.tessera,
        icona: pulito(modello.icon),
        tinta: pulito(modello.accent),
        conto: conto || 1,
        riavvio,
        chi: riavvio ? (modello.riavvio.chi || []).map(pulito).filter(Boolean) : [],
        /* I nomi di cosa aspetta: finiscono nel titolo e nell'elenco che si
         * apre toccandola, come per le luci accese. */
        voci: righe
          .map((riga) => ({ entity: pulito(riga?.entity), name: pulito(riga?.nome) }))
          .filter((una) => una.name || una.entity),
      });
      continue;
    }
    const righe = modello[ACCESE[voce.chiave]];
    const conto = Array.isArray(righe) ? righe.length : 0;
    if (conto < 1) continue;
    fuori.push({
      chiave: voce.chiave,
      tessera: voce.tessera,
      icona: pulito(modello.icon),
      tinta: pulito(modello.accent),
      conto,
      /* Cio' che e' acceso, una voce per riga: il nome e l'entita'.
       *
       * Il nome finisce nel titolo della pastiglia — non ci starebbe dentro —
       * e serve a chi si ferma sopra col dito o ascolta il lettore di schermo.
       * L'entita' serve all'elenco che si apre toccandola: «devi mostrare solo
       * quelli accesi e non una replica del popup widget». Le due cose vengono
       * dalla stessa riga e viaggiano insieme: due elenchi della stessa
       * lampadina — uno di nomi, uno di entita' — sarebbero due elenchi da
       * tenere allineati.
       *
       * Una riga puo' essere un NOME e basta: le stanze occupate sono posti,
       * non entita' — una stanza con tre rilevatori e' una stanza sola, e
       * quella stanza un `entity_id` non ce l'ha. Restano voci a pieno titolo:
       * senza, la pastiglia «2 stanze occupate» era l'unica che contava
       * qualcosa e non aveva un elenco da aprire, e il tocco finiva sulla sua
       * tessera — cioe' da nessuna parte, per chi quella tessera l'aveva
       * nascosta dalla Home. Chi tocca un numero vuole sapere QUALI: quella
       * risposta non puo' dipendere da un'altra tessera. */
      voci: righe
        .map((riga) =>
          typeof riga === "string"
            ? { entity: "", name: pulito(riga) }
            : { entity: pulito(riga?.entity), name: pulito(riga?.name) },
        )
        .filter((voce) => voce.name || voce.entity),
    });
  }
  /* Se le misure sparissero dall'elenco, le tue non si perderebbero dietro a
   * loro: qui si controlla che siano uscite, e in quel caso vanno in fondo. */
  if (!mieFatte) fuori.push(...lePastiglieMie(config, mie));
  /* Ogni pastiglia ha un'identita', e per quasi tutte e' la propria chiave: di
   * luci accese ce n'e' una sola. I rifiuti sono l'eccezione — un bidone per
   * pastiglia — e se la scrivono da se'. Chi disegna riconosce le pastiglie da
   * qui: due che si chiamassero uguale sarebbero la stessa, e una delle due
   * rinascerebbe a ogni giro. */
  return fuori.map((pastiglia) =>
    pastiglia.id ? pastiglia : { ...pastiglia, id: pastiglia.chiave },
  );
}

/* ── la cassetta della posta (#357) ──────────────────────────────────────── */

/**
 * Il passo della cassetta: cosa dice adesso, cosa se ne ricordava.
 *
 * «Animazione quando arriva Posta attivato da un sensore contact.» Il contatto
 * scatta quando il postino apre lo sportello e torna a riposo quando lo
 * richiude: l'apertura dura pochi secondi, e in quei pochi secondi non c'e'
 * nessuno davanti alla plancia. Guardare soltanto com'e' adesso vorrebbe dire
 * non accorgersene mai.
 *
 * La memoria serve a questo, e sono due numeri: com'era l'ultima volta che si
 * e' guardato, e da quando stava cosi'. Home Assistant dice `last_changed`,
 * cioe' il momento in cui lo stato e' diventato quello che e': una cassetta
 * chiusa che dichiara un momento PIU' RECENTE di quello che ci ricordavamo si
 * e' aperta e richiusa mentre non guardavamo. Non serve stare a vedere — si
 * legge dopo, ed e' esattamente il caso che conta.
 *
 * Con un'eccezione, che e' il riavvio di Home Assistant (#705): «ad ogni
 * riavvio del sistema da' posta in arrivo». Al riavvio gli stati rinascono
 * tutti con l'ora della ripartenza, e una cassetta chiusa da ieri dichiara un
 * momento piu' recente senza che nessuno l'abbia toccata. Quando il momento
 * nuovo cade nella ripartenza e quello ricordato e' di prima, non e' posta:
 * e' la cassetta che e' rinata (`citofono-e-posta.js`). La
 * memoria si aggiorna lo stesso, cosi' dal giro dopo si confronta con l'ora
 * giusta.
 *
 * `memoria` e' `{ aperto, cambiatoIl, arrivo, vista }`; `lettura` e'
 * `{ aperto, cambiatoIl, avvio }`, oppure niente quando la cassetta non e'
 * configurata o l'entita' non risponde. `avvio` e' quando e' ripartito Home
 * Assistant — un numero, o una funzione che lo calcola: lo si chiede solo
 * quando serve, perche' leggerlo vuol dire scorrere tutti gli stati e questa
 * funzione gira a ogni disegno. L'orologio non si tocca: chi chiama passa i
 * momenti gia' letti.
 */
export function passoDellaPosta(memoria, lettura) {
  const prima = memoria && typeof memoria === "object" ? memoria : {};
  const vista = Number(prima.vista) || 0;
  const primaAperto = typeof prima.aperto === "boolean" ? prima.aperto : null;
  const primaCambiatoIl = Number(prima.cambiatoIl) || 0;
  const primaArrivo = Number(prima.arrivo) || 0;
  const quando = Number(lettura?.cambiatoIl);
  if (!lettura || !Number.isFinite(quando))
    return {
      arrivata: primaArrivo > 0 && primaArrivo > vista,
      arrivo: primaArrivo,
      memoria: prima,
      cambiata: false,
    };

  const aperto = Boolean(lettura.aperto);
  const rinata = () =>
    eSoloRinato(
      primaCambiatoIl,
      quando,
      typeof lettura.avvio === "function" ? lettura.avvio() : lettura.avvio,
    );
  let arrivo = primaArrivo;
  if (primaAperto === null) {
    /* Il primo sguardo: di prima non si sa niente. Una cassetta aperta adesso
     * e' posta che aspetta; una chiusa non racconta il suo passato, e
     * annunciarla vorrebbe dire salutare con «e' arrivata la posta» chiunque
     * finisca di configurare il sensore. */
    if (aperto) arrivo = quando;
  } else if (aperto && (!primaAperto || quando > primaCambiatoIl)) {
    /* Aperta prima e aperta adesso, con un momento nuovo: se e' solo rinata
     * e' la stessa apertura di prima, gia' annunciata. */
    if (!primaAperto || !rinata()) arrivo = quando;
  } else if (!aperto && !primaAperto && quando > primaCambiatoIl) {
    if (!rinata()) arrivo = quando;
  }

  const dopo = { aperto, cambiatoIl: quando, arrivo, vista };
  return {
    arrivata: arrivo > 0 && arrivo > vista,
    arrivo,
    memoria: dopo,
    cambiata:
      dopo.aperto !== primaAperto ||
      dopo.cambiatoIl !== primaCambiatoIl ||
      dopo.arrivo !== primaArrivo,
  };
}

/** «L'ho ritirata»: la pastiglia torna a riposo fino al prossimo arrivo. */
export function postaRitirata(memoria, adesso) {
  const prima = memoria && typeof memoria === "object" ? memoria : {};
  /* Non basta segnare adesso: se l'orologio del dispositivo e' indietro
   * rispetto a quello di Home Assistant, «adesso» sarebbe piu' vecchio
   * dell'arrivo e la pastiglia resterebbe li' a ripetere la stessa cosa. */
  return { ...prima, vista: Math.max(Number(adesso) || 0, Number(prima.arrivo) || 0) };
}
