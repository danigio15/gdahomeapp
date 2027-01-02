/* Le commissioni: quello che il ponte fa da se' per il telefono.
 *
 * Dopo la stretta di mano il ponte non guarda dentro ai messaggi: sono roba
 * fra il telefono e Home Assistant. Con un'eccezione, ed e' questa: tutto
 * quello che riguarda la plancia, che in Home Assistant non c'e'.
 *
 * Sono quattro cose: i file della plancia (`ponte/http`, e `ponte/http-molti`
 * quando sono tanti insieme), dove sta e com'e'
 * (`ponte/plancia`), la sua configurazione (`dashboardmodern/config/…`, che
 * la pagina chiede come la chiederebbe all'integrazione e che qui tiene il
 * ponte), e le chiamate REST che la pagina fa a Home Assistant per lo storico
 * e le istantanee.
 *
 * La plancia vera — quella di DashboardModern, che l'app fa girare dentro un
 * WebView invece di rifarla — e' fatta di file: una pagina, un foglio di
 * stile, duecentosettanta moduli, i caratteri, i ritratti. Quei file li serve
 * Home Assistant, su una porta che dal telefono non si vede: in casa forse,
 * da fuori no, e in ogni caso l'app non sa dov'e' e non deve saperlo. L'unica
 * cosa che il telefono sa raggiungere e' il ponte.
 *
 * Quindi i file li chiede al ponte, sullo stesso filo di tutto il resto:
 *
 *     {id, type: "ponte/http", metodo: "GET", percorso: "/dashboardmodern_static/…"}
 *
 * e il ponte va a prenderli e li rimanda dentro una risposta col suo numero,
 * nella forma che ha ogni risposta di Home Assistant — cosi' per il filo
 * dell'app e' un comando come un altro. La stessa strada la fanno le chiamate
 * REST che la plancia usa per lo storico e per le istantanee delle
 * telecamere.
 *
 * Due strade, e sono diverse apposta:
 *
 *   - `/api/…` passa dal Supervisor, col suo segno. E' l'unica via che un
 *     add-on ha per chiamare l'API di Home Assistant senza avere un segno di
 *     Home Assistant, ed e' la stessa che fa il filo.
 *   - `/dashboardmodern_static/…` va dritta al contenitore di Home Assistant,
 *     senza nessun segno: sono file pubblici, e il Supervisor quella strada
 *     non la fa passare — inoltra `/api/` e basta.
 *
 * Tutto il resto no. Questo non e' un proxy verso Home Assistant: sono due
 * cartelle, e il telefono non ottiene di qui niente che non avesse gia' col
 * filo, che dopo l'abbinamento puo' chiedere a Home Assistant qualunque cosa.
 *
 * Una commissione non passa da qui: `ponte/telefono/sostituisci`, che fa il
 * filo stesso (`ponte.js`). E' il telefono appena riabbinato che stacca
 * quello che era prima, dandone il vecchio segno: la usa solo un telefono
 * entrato col suo segno, vale solo per se stesso, e senza il segno giusto non
 * stacca nessuno (`sostituisci` in `dispositivi.js`). Nel ponte non si vede
 * nulla: ne' il segno, che si confronta per impronta, ne' chi era.
 *
 * Neanche `ponte/telefono/chi-sono`, sempre del filo (`ponte.js`): il
 * telefono dice marca, modello, versione del sistema e dell'app, e il nome
 * che chi lo usa ha scritto alla domanda «Di chi e' questo telefono?». Lo
 * usa solo un telefono entrato col suo segno (un utente abbinato), e vale
 * solo per la sua riga: l'identificativo lo mette il ponte, non il
 * telefono. Sono parole corte ripulite (`chiE` in `dispositivi.js`), servono
 * al nome della riga fra i «Telefoni abbinati» se nessuno l'ha rinominata a
 * mano, e nel ponte non si vede nulla: nessun registro le scrive.
 *
 * E i fornitori di energia, `dashboardmodern/fornitori/*` (`fornitori.js`):
 * collegare E.ON o ENGIE perche' le bollette diventino sensori di Home
 * Assistant. Li usa solo un utente entrato — un telefono col suo segno, o la
 * plancia aperta dentro Home Assistant — e solo se amministra la casa
 * (`SOLO_CHI_AMMINISTRA`); l'accesso a meta' (il codice SMS, l'indirizzo da
 * incollare) e' di chi l'ha cominciato e vale dieci minuti. La password di
 * E.ON passa una volta verso E.ON e non si scrive da nessuna parte, quella di
 * ENGIE non passa nemmeno; restano i gettoni del fornitore, in
 * `/data/fornitori.json` che legge solo il ponte. Nel ponte non si vede
 * nulla: nessuna pagina, nessuna console, e il registro dice solo il nome
 * del fornitore e il tipo di un errore.
 */

import { MESSAGGIO_CHI, MESSAGGIO_MANDA } from "../plancia/src/core/messaggio-di-casa.js";
import {
  CHIAVE_ANTIFURTO_SU_MISURA,
  ilCodiceApreIlModo,
  normalizzaModiSuMisura,
} from "../plancia/src/core/antifurto-su-misura.js";
import {
  CHIAVE_MURO,
  MURO_CODICE,
  MURO_FONTE,
  fonteDaiValori,
  fonteSenzaCodici,
  muroPulito,
} from "../plancia/src/core/plancia-a-muro.js";
import { QUADRO_DI_DIFETTO } from "./rapporto.js";
import { sezioniSpente } from "./sezioni-della-plancia.js";
import { request as richiestaHttp } from "node:http";
import { request as richiestaHttps } from "node:https";
import { gzipSync } from "node:zlib";

import {
  Configurazione,
  eConfigurata,
  PROFILO_PRINCIPALE,
  ScattoTroppoGrande,
  STATO,
} from "./configurazione.js";
import { DISPOSITIVI_MASSIMI, ENTITA_MASSIME } from "./catalogo.js";
import {
  BASE_DELLE_FOTO,
  BASE_DI_CASA,
  CARTELLE_DEI_CARICAMENTI,
  CartellaDelleFotoPiena,
  FOTO_MASSIMA,
} from "./foto.js";
import { ModelloRifiutato } from "./modelli-3d.js";
import { FotoDelRiposoNo } from "./le-foto-del-riposo.js";
import { BASE as BASE_DELLA_PLANCIA } from "./plancia.js";
import { ChatHaDettoNo } from "./chat.js";
import { I_MARCHI, QuestoNoNo, ilMarchioDi } from "./aggiornamenti.js";
import {
  AVVISO_ACCETTA,
  AVVISO_STATO,
  AvvisoDelMarketplace,
  AvvisoNo,
} from "./l-avviso-del-marketplace.js";
import { CentralinoHaDettoNo, SenzaCentralino } from "./segnalazioni.js";
import { SegnalazioniDellaPlancia } from "./segnalazioni-della-plancia.js";
import {
  eDiQuestaVita,
  laVede,
  PremiumRichiesto,
  QuellaPlanciaNo,
  TroppePlance,
} from "./plance.js";
import { aggiungiUnaPlancia } from "./plancia-nuova.js";
import { LicenzaNo } from "./licenze.js";
import {
  eUnaViaDelleTelecamere,
  perLaVia,
  percorsoSenzaTrucchi,
  senzaIGettoniDelleTelecamere,
} from "./dogana.js";
import { Go2rtcNo, flussiScritti, flussoDellaTelecamera } from "./go2rtc.js";
import { iFili, iRami, laMappaDisegnata } from "./mappa-zigbee.js";
import { comeSiPresenta } from "./zigbee.js";
import {
  amministratoriDellaPlancia,
  conservaGliAmministratori,
  puoConfigurare,
} from "./chi-configura.js";
import { CHIAVE_AUTOMAZIONI } from "../plancia/src/core/automazioni.js";
import { COMANDI_DELLE_AUTOMAZIONI } from "./automazioni.js";
import { COMANDI_COLLEGA } from "./collega.js";
import { COMANDI_DELLE_INTEGRAZIONI } from "./integrazioni.js";
import {
  COMANDI_ANTIFURTO,
  COMANDI_AUDIO,
  COMANDI_GDAAUTO,
  COMANDI_GDANAV,
  COMANDI_TECNOALARM,
} from "./centrale-tecnoalarm.js";
import { COMANDI_DEGLI_AIUTANTI } from "./aiutanti.js";

/* Quando chi chiede non ha nessuna plancia. Non e' un guasto ed e' l'app a
 * scriverlo, percio' il codice e' uno suo e non uno di Home Assistant. */
export const NIENTE_PER_TE = "niente_per_te";

export const TIPO = "ponte/http";

/* Gli stessi file, ma piu' d'uno per volta.
 *
 * Un file per commissione va benissimo dentro casa: la rete e' locale, e il
 * giro non si sente. Fuori casa il giro passa dal centralino, e la plancia a
 * freddo ne fa **trecentosettantanove**: e' il minuto in cui si vede girare la
 * rotella, e non sono i byte — sono i giri. Misurato con un browser vero e
 * ottanta millesimi di giro: sei secondi, di cui cinque di andate e ritorni.
 *
 * Il servitore legge dalla pagina che ha appena servito l'elenco dei file che
 * la pagina dice di volere subito — le righe `modulepreload`, che stanno li'
 * per questo — e li chiede in nove pacchi mentre il browser sta ancora
 * leggendo l'intestazione. Trecentosettantanove giri diventano nove.
 *
 * Non e' una strada nuova: ogni file del pacco passa dalla stessa porta di
 * sempre, coi suoi controlli e il suo «chi vede quale plancia». E' la stessa
 * strada, fatta una volta invece di quaranta. */
export const TIPO_MOLTI = "ponte/http-molti";

export const TIPO_PLANCIA = "ponte/plancia";

/* Le plance di questa casa: piu' d'una, come nella dashboard.
 *
 * Aggiungerne una e togliere una sono atti di configurazione, come abbinare un
 * telefono: si fanno dalla scheda dell'add-on, dietro l'autenticazione di Home
 * Assistant, e si fanno anche dall'app. Non e' una svista: un telefono
 * abbinato riscrive gia' la configurazione di una plancia intera con
 * `config/set`, e tenerlo fuori da qui non proteggerebbe niente. */
/* Le telecamere chiuse quando non si riesce a sapere quali lo sono: tutte.
 * E' un insieme che dice di si' a ogni telecamera, cosi' chi lo usa
 * (`dogana.js`, `notifiche.js`) chiude senza saperlo. */
class TutteLeTelecamere extends Set {
  has() {
    return true;
  }

  get size() {
    return Number.POSITIVE_INFINITY;
  }
}
export const TUTTE_CHIUSE = Object.freeze(new TutteLeTelecamere());

const PLANCE = new Map([
  ["ponte/plance/elenco", "elenco"],
  ["ponte/plance/aggiungi", "aggiungi"],
  ["ponte/plance/rinomina", "rinomina"],
  ["ponte/plance/togli", "togli"],
]);
/* Dove sta questa casa sulla rete di casa, adesso.
 *
 * Le stesse tre cose che si dicono a un telefono che si abbina
 * (`ritorno.js`), chieste sul filo invece che dentro il QR code. Serve
 * perche' quelle tre cose si dicevano **una volta sola**, e un indirizzo
 * detto una volta sola invecchia: chi abbina la casa stando fuori non ne ha
 * mai sentito nessuno, e chi l'ha abbinata in casa se lo tiene anche quando
 * il router, a un riavvio, ne da' un altro. In tutti e due i casi il telefono
 * passa dal centralino stando sul divano — funziona, e si sente.
 *
 * Il telefono lo chiede sul filo che ha gia' aperto, cioe' dopo la stretta di
 * mano e dentro la cifratura: chi risponde e' questa casa e nessun altro. E
 * l'indirizzo non gli si fa credere sulla parola — ci bussa, e lo tiene solo
 * se risponde. */
const DOVE_TORNARE = "ponte/casa/dove";
/* Il video dritto da go2rtc (`go2rtc.js`). */
const GO2RTC_STATO = "ponte/go2rtc/stato";
const GO2RTC_OFFERTA = "ponte/go2rtc/offerta";
const ENTITA_TELECAMERA = /^camera\.[a-z0-9_]+$/;

/* Se questa casa ha il cruscotto di chi installa, la gestione, o tutt'e due.
 *
 * Una domanda sola per due voci del menu, perche' sono la stessa domanda fatta
 * a chi la sa: due giri sul filo per due campi sarebbero due giri. */
const IL_QUADRO = "ponte/quadro/stato";

/* Le licenze di questa casa (`licenze.js`, e il contratto in
 * `docs/LICENZE.md`): com'e' messa, una ricevuta del negozio da girare al
 * quadro, un codice regalo da riscattare.
 *
 * **Non** sono di chi amministra: gdahome Premium e' della casa, e chiunque
 * abbia un telefono abbinato la vede e la puo' comprare o riscattare — come
 * in un negozio chiunque puo' fare un regalo. Quello che si ottiene e' piu'
 * roba per tutti, non un potere su qualcuno. */
/* Quanto si aspetta il quadro, al massimo, quando un telefono chiede la
 * licenza: vedi `_laLicenzaFresca`. */
export const ATTESA_DELLA_LICENZA = 4000;

const LICENZA = new Map([
  ["ponte/licenza/stato", "stato"],
  ["ponte/licenza/negozio", "negozio"],
  ["ponte/licenza/riscatta", "riscatta"],
]);

/* Le automazioni della plancia (`cd_automazioni`) le scrive solo chi ha un
 * utente.
 *
 * Sono quelle rimaste dalla versione di prova che le eseguiva l'add-on:
 * adesso le esegue Home Assistant, e la plancia invita a convertirle in
 * automazioni sue (`ponte/automazioni/salva`). Finche' restano qui non
 * partono, ma sono ancora comandi alla casa scritti da qualcuno. Chi salva la configurazione senza un nome — un telefono abbinato
 * prima che i telefoni si intestassero a qualcuno — salva tutto il resto (se
 * la plancia glielo lascia, `chi-configura.js`), ma le automazioni
 * restano quelle che erano: quelle salvate, o nessuna. Torna i valori da
 * salvare. */
export function conservaLeAutomazioni(nuovi, salvati, chiChiede = "") {
  if (!nuovi || typeof nuovi !== "object") return nuovi;
  if (String(chiChiede || "").trim()) return nuovi;
  const prima = salvati && typeof salvati === "object" ? salvati[CHIAVE_AUTOMAZIONI] : undefined;
  if (nuovi[CHIAVE_AUTOMAZIONI] === prima) return nuovi;
  const fuori = { ...nuovi };
  if (prima === undefined) delete fuori[CHIAVE_AUTOMAZIONI];
  else fuori[CHIAVE_AUTOMAZIONI] = prima;
  return fuori;
}

const CONFIG_GET = "dashboardmodern/config/get";
/* Codici sbagliati sul pannello a muro, per chi scrive, in un minuto. */
const CODICI_SBAGLIATI_AL_MINUTO = 5;
const CONFIG_SET = "dashboardmodern/config/set";
const EVENTO_CONFIGURAZIONE = "dashboardmodern_config";
const CONFIG_RESTORE = "dashboardmodern/config/restore";
/* Chi sta guardando, chiesto con le parole di Home Assistant.
 *
 * Il filo verso Home Assistant e' aperto col segno del Supervisor: se questa
 * domanda arrivasse a Home Assistant, la risposta sarebbe l'add-on — un
 * amministratore — per chiunque la facesse, e la dogana la ferma apposta
 * (`dogana.js`, tutto `auth/` tranne la firma degli indirizzi). Ma la pagina
 * ha bisogno di saperlo: la Config si apre solo a chi la casella «Utente
 * admin» nomina (`chi-configura.js`), e nell'app la pagina da sola non ha
 * nessun modo di sapere chi tiene in mano il telefono.
 *
 * Allora risponde il ponte, che lo sa: l'utente a cui e' intestato il
 * telefono che ha aperto il filo, o quello che l'ingress dice che sta
 * guardando dentro Home Assistant. La risposta ha la forma di quella di Home
 * Assistant — `id`, `name`, `is_admin` — e una riga in piu', che Home
 * Assistant non ha: `gdahome_config`, se a lui la Config della plancia si
 * apre. La decide il ponte, con la stessa regola con cui poi accetta o
 * rifiuta il salvataggio: due regole, una nella pagina e una qui, prima o poi
 * direbbero due cose diverse. E il salvataggio vuole due cose: che chi chiede
 * amministri la casa, e che la casella — se e' piena — lo nomini. */
const CHI_SONO = "auth/current_user";
/* Le revisioni di una o piu' plance, e nient'altro.
 *
 * Un tablet a muro non perde mai il fuoco, e la plancia rilegge la
 * configurazione quando lo riprende: una modifica fatta dal telefono arrivava
 * sul tablet solo al riavvio. Chiedere lo scatto intero ogni pochi secondi
 * vorrebbe dire centinaia di kB a giro, anche da fuori casa; questa risposta
 * sono pochi byte, e lo scatto si chiede solo quando il numero e' cambiato. */
const CONFIG_REVISIONI = "ponte/config/revisioni";
const REVISIONI_AL_MASSIMO = 8;
const CATALOGO = "dashboardmodern/integrations/catalog";
const FOTO_ELENCO = "dashboardmodern/www/list";
const FOTO_CARICA = "dashboardmodern/www/upload";
/* Quante foto carica una persona in dieci minuti: piu' di quelle che servono
 * a rifare tutte le stanze, meno di quelle che servono a riempire un disco. */
const FOTO_PER_FINESTRA = 40;
const FOTO_FINESTRA = 10 * 60 * 1000;
/* Le foto della cornice del tablet a muro (`le-foto-del-riposo.js`): stanno
 * nel ponte e non escono di casa. L'elenco e le foto le legge chi e' entrato
 * e vede una plancia; caricarle e toglierle lo fa solo chi amministra. */
const RIPOSO_ELENCO = "ponte/riposo/foto/elenco";
const RIPOSO_LEGGI = "ponte/riposo/foto/leggi";
const RIPOSO_CARICA = "ponte/riposo/foto/carica";
const RIPOSO_TOGLI = "ponte/riposo/foto/togli";
const COMANDI_DEL_RIPOSO = new Set([RIPOSO_ELENCO, RIPOSO_LEGGI, RIPOSO_CARICA, RIPOSO_TOGLI]);
/* Il modello 3D della Casa 3D (#440, `modelli-3d.js`): arriva a pezzi e
 * riparte a pezzi. Quanti se ne finiscono per persona in dieci minuti: uno
 * sbagliato e rifatto, due, tre — non trenta. */
const MODELLO_INIZIA = "ponte/casa3d/modello/inizia";
const MODELLO_PEZZO = "ponte/casa3d/modello/pezzo";
const MODELLO_FINE = "ponte/casa3d/modello/fine";
const MODELLO_LEGGI = "ponte/casa3d/modello/leggi";
const MODELLO_TOGLI = "ponte/casa3d/modello/togli";
const COMANDI_DEL_MODELLO = new Set([
  MODELLO_INIZIA,
  MODELLO_PEZZO,
  MODELLO_FINE,
  MODELLO_LEGGI,
  MODELLO_TOGLI,
]);
const MODELLI_PER_FINESTRA = 6;
/* Lo spegnimento programmato del clima (#364): nell'integrazione lo tiene
 * Home Assistant, qui lo tiene il ponte (`spegnimento.js`). */
/* Cosa c'e' da aggiornare in casa, e i due tasti per farlo.
 *
 * Non hanno il nome della dashboard — `dashboardmodern/…` — e non e' una
 * distrazione: questi tre comandi non esistono nella plancia. Li' la tessera
 * degli aggiornamenti legge gli stati che il browser ha gia' in mano e chiama
 * `update.install` da se'; qui il telefono gli stati non ce li ha, e chiederli
 * per contare tre righe vorrebbe dire tirarsi giu' tutta la casa. Sono roba
 * del ponte, e si chiamano come quello che fanno. */
const AGGIORNAMENTI_ELENCO = "ponte/aggiornamenti/elenco";
const AGGIORNAMENTI_INSTALLA = "ponte/aggiornamenti/installa";
const AGGIORNAMENTI_RIAVVIA = "ponte/aggiornamenti/riavvia";
/* Se Home Assistant aspetta un riavvio per finire un aggiornamento: una
 * lettura, come l'elenco. */
const AGGIORNAMENTI_RIAVVIO = "ponte/aggiornamenti/riavvio";
/* Il segno di chi si aggiorna. Si chiede per **entita'**, e non per
 * indirizzo: dove andarlo a prendere lo decide il ponte, guardando quello che
 * Home Assistant ha dichiarato. */
const AGGIORNAMENTI_LOGO = "ponte/aggiornamenti/logo";
/* Le note lunghe di una versione: quelle che la finestra di Home Assistant
 * mostra, e che l'app mostra dentro di se'. */
const AGGIORNAMENTI_NOTE = "ponte/aggiornamenti/note";
/* L'avviso del Marketplace per l'utente di GdAHome
 * (`l-avviso-del-marketplace.js`): leggerlo, e accettarlo quando una persona
 * che amministra la casa l'ha letto e ha premuto il tasto. */

const TIMER_ELENCO = "dashboardmodern/clima/timer/list";
/* Le unita' che lo spegnimento programmato puo' spegnere: quelle che la
 * pagina del clima mette nella casella dell'unita'. */
const UN_CLIMA_DA_SPEGNERE =
  /^(climate|switch|input_boolean|fan|humidifier|water_heater)\.[a-z0-9_]+$/;
const TIMER_METTI = "dashboardmodern/clima/timer/set";
const TIMER_TOGLI = "dashboardmodern/clima/timer/clear";

/* Le segnalazioni della plancia: adesso passano.
 *
 * Per mesi qui c'era un rifiuto in blocco, e la frase era «Le segnalazioni
 * stanno nell'app, non nella plancia». Si vedeva cosi': la finestra si apriva,
 * il modulo c'era, e sopra una riga rossa. Chi sta davanti a Home Assistant e
 * trova un difetto e' nel momento esatto in cui vuole dirlo, e gli si
 * rispondeva «scaricati l'app».
 *
 * Adesso vanno dalla stessa strada dell'app — il ponte, il centralino, la
 * issue — e la traduzione fra i due vocabolari sta in un file suo
 * (`segnalazioni-della-plancia.js`). Sulla issue l'etichetta diventa
 * `da-home-assistant`, e la stampa il ponte perche' quale dei due comandi sia
 * arrivato lo sa solo lui.
 *
 * Restano rifiutati i tre di **chi risponde** — la coda di tutte le case,
 * prendersi una segnalazione, rispondere come manutentore. Quelli stanno nella
 * console dell'app, e accendere qui dei bottoni che nessuno serve vorrebbe
 * dire una finestra che promette e non fa. */
const TICKET_ELENCO = "dashboardmodern/tickets/list";
const TICKET_CREA = "dashboardmodern/tickets/create";
const TICKET_SINCRONIZZA = "dashboardmodern/tickets/sync";
const TICKET_FILO = "dashboardmodern/tickets/thread";
const TICKET_RISPONDI = "dashboardmodern/tickets/reply";
const TICKET_NON_LETTI = "dashboardmodern/tickets/unread";
const TICKET_BUTTA = "dashboardmodern/tickets/delete";
const TICKET_FIRMA = /^dashboardmodern\/tickets\/auth\//;
const TICKET_DI_CHI_RISPONDE = new Set([
  "dashboardmodern/tickets/queue",
  "dashboardmodern/tickets/answer",
  "dashboardmodern/tickets/take",
]);
const NELLA_CONSOLE = "La coda di chi risponde sta nella console dell'app.";
const NIENTE_BOZZE =
  "Da qui una segnalazione o parte o non si scrive: non ci sono bozze da buttare.";

/* L'anagrafe della casa, per chi disegna.
 *
 * «Non devi mettere le entita' ma i dispositivi non connessi, cosi' come li
 * mostri nel cruscotto installatore.»
 *
 * Il cruscotto quei dispositivi li sa perche' glieli manda questo ponte, che i
 * registri li legge gia' per il rapporto. La plancia no: chi disegna i
 * registri non li ha, e chiederli a Home Assistant e' la porta che la #553 ha
 * chiuso. Dentro Home Assistant glieli lascia il pannello; nell'app non glieli
 * lasciava nessuno, e l'avviso tornava a contare le entita'.
 *
 * Quindi li passa il ponte, che ce li ha gia' in mano e li tiene da parte
 * cinque minuti: nessuna domanda in piu' a Home Assistant, e una risposta
 * sola per caricamento. Comincia per `ponte/` perche' e' roba di questo ponte
 * e non un comando di Home Assistant travestito: dentro Home Assistant la
 * plancia se lo sente dire «non conosco», ed e' la risposta giusta — li' i
 * registri ce li ha gia'.
 *
 * Escono due mappe e nient'altro: di chi e' ogni entita', e come si chiama
 * quel qualcuno. **Nessuno stato.** */
const REGISTRI = "ponte/registri";
/* L'indirizzo di un punto, per la posizione dell'auto (`indirizzi.js`). */
const INDIRIZZO = "ponte/indirizzo";
/* Lo storico dell'energia, per il resoconto del mese (`_loStoricoDellEnergia`). */
export const STORICO_DELL_ENERGIA = "ponte/energia/storico";
const GIORNO_SCRITTO = /^\d{4}-\d{2}-\d{2}$/;
const DIMMI_IL_DISPOSITIVO = "ponte/zigbee/dimmi";
/* Lo sport (`sport.js`): `ponte/sport/risultati`, `ponte/sport/squadre`,
 * `ponte/sport/dettaglio`,
 * `ponte/sport/logo`. Solo per chi e' entrato: vedi `_loSport`. */
const LO_SPORT = "ponte/sport/";
/* I prezzi dei distributori vicino a casa (`carburanti.js`, #621). Solo per
 * chi e' entrato: vedi `_iCarburanti`. */
const I_CARBURANTI = "ponte/carburanti/vicino";

/* La chat di assistenza della dashboard: quattro comandi sono di chi chiede, e
 * li fa il ponte per ogni casa. */
const CHAT_STATO = "dashboardmodern/chat/state";
const CHAT_FILO = "dashboardmodern/chat/thread";
const CHAT_MANDA = "dashboardmodern/chat/send";
const CHAT_DIMENTICA = "dashboardmodern/chat/forget";

/* E quattro sono di chi risponde: la coda di tutte le case, aprirne una,
 * rispondere, buttarla via. Li fa lo stesso ponte, ma solo dove c'e' la chiave
 * della console — cioe' in una casa sola al mondo.
 *
 * Due nomi per la stessa porta, e non e' una svista. Quelli col prefisso della
 * dashboard sono i comandi che la finestra dell'assistenza **gia' manda**: e'
 * il Cruscotto della plancia, mille e duecento righe scritte e tradotte, e
 * riscriverlo per cambiargli il nome ai comandi sarebbe stato l'unico lavoro
 * di tutta la giornata. Quelli col prefisso del ponte sono per l'app, che la
 * dashboard non la nomina da nessuna parte. Sotto c'e' lo stesso metodo. */
const DI_CHI_RISPONDE = new Map([
  ["dashboardmodern/chat/queue", "coda"],
  ["dashboardmodern/chat/open", "apri"],
  ["dashboardmodern/chat/answer", "rispondi"],
  ["dashboardmodern/chat/drop", "butta"],
  ["ponte/console/coda", "coda"],
  ["ponte/console/apri", "apri"],
  ["ponte/console/rispondi", "rispondi"],
  ["ponte/console/butta", "butta"],
]);

/* La pagina, per abitudine vecchia, tiene anche una copia per utente della
 * configurazione in Home Assistant (`frontend/*_user_data`), con questa
 * chiave e coi numeri sotto i settecentomila. Il ponte del pannello la ferma
 * per non avere due scrittori; qui si fa lo stesso, e per la stessa ragione.
 * Le altre chiavi di `frontend/*_user_data` non sono nostre e vanno in Home
 * Assistant come tutto il resto. */
const CHIAVE_VECCHIA = "dashboardmodern_integration_config";
const NUMERO_MODERNO = 700000;

const METODI = new Set(["GET", "POST", "PUT", "DELETE"]);

/* Le commissioni che cambiano la casa o la macchina, e non solo la plancia
 * che uno sta guardando: aggiungere e togliere plance, installare e
 * riavviare, aprire la rete Zigbee, riscrivere la configurazione che vale per
 * tutti, e la coda di chi risponde alle chat di tutte le case. Le fa solo chi
 * amministra — come in Home Assistant, dove le stesse cose stanno dietro la
 * voce da amministratore. Chi non amministra riceve un no ben scritto, e la
 * plancia se lo tiene come si tiene un salvataggio non riuscito. */
const SOLO_CHI_AMMINISTRA = new Set([
  "ponte/plance/aggiungi",
  "ponte/plance/rinomina",
  "ponte/plance/togli",
  "ponte/aggiornamenti/installa",
  "ponte/aggiornamenti/riavvia",
  /* «Riavvia ora» nel riquadro «Se cade internet»: spegne la rete di casa. */
  "ponte/internet-caduto/riavvia",
  /* Il codice della centrale per la Notte automatica (`i-modi-della-casa.js`). */
  "ponte/modi-della-casa/codice",
  /* L'avviso del Marketplace: Home Assistant lo fa leggere e accettare solo
   * a chi amministra (`require_admin`), e qui vale lo stesso. */
  AVVISO_STATO,
  AVVISO_ACCETTA,
  "ponte/zigbee/apri",
  "ponte/zigbee/chiudi",
  "ponte/zigbee/rinomina",
  "ponte/zigbee/elimina",
  "dashboardmodern/config/set",
  "dashboardmodern/config/restore",
  "dashboardmodern/chat/queue",
  "dashboardmodern/chat/open",
  "dashboardmodern/chat/answer",
  "dashboardmodern/chat/drop",
  "ponte/console/coda",
  "ponte/console/apri",
  "ponte/console/rispondi",
  "ponte/console/butta",
  /* I fornitori di energia (`fornitori.js`): vedere chi e' collegato e
   * collegare sono gia' le chiavi dell'area clienti della casa. */
  "dashboardmodern/fornitori/stato",
  "dashboardmodern/fornitori/inizia",
  "dashboardmodern/fornitori/collega",
  "dashboardmodern/fornitori/codice",
  "dashboardmodern/fornitori/incolla",
  "dashboardmodern/fornitori/annulla",
  "dashboardmodern/fornitori/aggiorna",
  "dashboardmodern/fornitori/scollega",
  /* Le foto della cornice del tablet a muro: le vede tutta la casa, e chi le
   * mette e le toglie e' chi la amministra. */
  "ponte/riposo/foto/carica",
  "ponte/riposo/foto/togli",
]);

/* Un file della plancia sta sotto il megabyte; una risposta di Home Assistant
 * — lo storico di un mese — puo' essere molto di piu'. Oltre questo non e'
 * una risposta: e' qualcuno che riempie la memoria. */
const RISPOSTA_MASSIMA = 16 * 1024 * 1024;
const CORPO_MASSIMO = 4 * 1024 * 1024;
const ATTESA = 30_000;

/* Quante commissioni si fanno insieme. Una plancia che parte a freddo ne
 * chiede trecento in pochi secondi: farle tutte nello stesso istante vuol
 * dire trecento connessioni aperte verso Home Assistant, che su un Raspberry
 * e' un modo per farlo pensare ad altro. Otto alla volta bastano a tenere il
 * filo pieno, e le altre aspettano il loro turno. */
const INSIEME = 8;

/* Quanto grosso puo' essere un pacco.
 *
 * Il telaio della presa si ferma a un megabyte — sia qui sia sul centralino —
 * e quello che ci deve stare non e' il pacco: e' il pacco in base64, dentro
 * una busta cifrata. Trecentottantaquattro kilobyte di file diventano
 * cinquecentododici di base64, e la busta ci sta larga.
 *
 * I file si contano **dopo** la compressione, che e' quello che viaggia. Un
 * modulo della plancia compresso sta sotto i dodici kilobyte in media, quindi
 * in un pacco ce ne stanno una trentina; il piu' grosso di tutti — il runtime,
 * centosettantasei — ci sta due volte.
 *
 * Quando il pacco e' pieno gli altri restano fuori, e non c'e' niente da
 * dirsi: chi li ha chiesti vede quali non sono tornati e li richiede. Meglio
 * un pacco in meno che un telaio che nessuno riesce a leggere. */
const IN_UN_PACCO = 40;
const UN_PACCO_PESA = 384 * 1024;

/* Quello che vale la pena comprimere: testo. Un modulo JavaScript si riduce a
 * un quarto, e passa dal centralino, che e' la strada lenta. Un'immagine e'
 * gia' compressa, e la si lascia stare.
 *
 * E il WebAssembly: il motore dei DWG (LibreDWG) pesa 10,8 MB e compresso
 * 2,5. Da fuori casa, intero, in base64 erano 14 MB in coda verso il
 * telefono; il centralino oltre gli 8 chiude il filo («troppo indietro nel
 * leggere») e sul telefono usciva «Questo DWG non si legge». */
const DA_COMPRIMERE = /^(text\/|application\/(javascript|json|xml|x-javascript|wasm)|image\/svg)/i;
const ALMENO = 512;

/* Un percorso e' fatto di lettere, numeri e pochi segni. Niente `..`, niente
 * caratteri di controllo: quello che il browser della plancia chiede sta
 * tutto qui dentro, e il resto e' qualcuno che prova.
 *
 * Lo **spazio** c'e', e prima non c'era. I file della plancia hanno nomi
 * semplici, ma sotto `/local/` stanno le foto di casa, e quei nomi li
 * sceglie chi le ha scattate: «mia auto.png». Il servitore dell'app scioglie
 * i segni di percentuale prima di chiedere — un nome di file e' il nome, non
 * il modo in cui viaggia — e con lo spazio vietato qui quella foto tornava
 * «percorso non valido». Dall'altra parte `foto.js` lo spazio lo accetta gia'
 * (`PEZZO_BUONO`), e verso Home Assistant ci pensa `new URL`, che rimette la
 * percentuale dov'era. */
const PERCORSO_BUONO = /^\/[A-Za-z0-9_\-./~%+@:=&?,!()*; ]*$/;

/* Senza leggere il JSON: la maggior parte dei messaggi del telefono sono
 * comandi per Home Assistant e non vanno nemmeno aperti. */
export function eUnaCommissione(testo) {
  return (
    typeof testo === "string" &&
    (testo.includes('"ponte/') ||
      testo.includes('"dashboardmodern/') ||
      testo.includes('"frontend/') ||
      testo.includes(`"${CHI_SONO}"`))
  );
}

/* Quello che un filo senza utente puo' chiedere: le letture con cui la
 * plancia si disegna (i suoi file, la plancia e l'elenco di quelle aperte a
 * tutti, la loro configurazione e le revisioni), chi e', la licenza della
 * casa, e le risposte innocue al codice vecchio. Niente che scriva. */
function PER_CHI_NON_E_ENTRATO(tipo, detto) {
  if (tipo === TIPO_MOLTI || tipo === TIPO_PLANCIA || tipo === CHI_SONO) return true;
  /* Cosa c'e' nel menu dell'app: i codici dentro arrivano solo a chi
   * amministra (`_ilQuadro`), e un filo senza utente non amministra. */
  if (tipo === IL_QUADRO) return true;
  if (tipo === CONFIG_GET || tipo === CONFIG_REVISIONI) return true;
  if (tipo === "ponte/plance/elenco") return true;
  if (LICENZA.has(tipo)) return true;
  /* Le GET di Home Assistant con cui la plancia legge storico e statistiche:
   * la dogana di `ponte/http` le filtra gia' (`dogana.js`). */
  if (tipo === TIPO) return String(detto?.metodo ?? "GET").toUpperCase() === "GET";
  return eLaCopiaVecchia(detto);
}

/* Un file in base64 dentro il messaggio, tornato byte: `null` se non e'
 * base64 o se in byte passerebbe `massimo` (si guarda prima di decodificare,
 * per non mettere in memoria quello che poi si butta). */
function dalBase64(testo, massimo) {
  if (typeof testo !== "string" || !testo) return null;
  if (testo.length > Math.ceil((massimo * 4) / 3) + 4) return null;
  if (!/^[A-Za-z0-9+/]+=*$/.test(testo)) return null;
  const byte = Buffer.from(testo, "base64");
  return byte.length ? byte : null;
}

function eLaCopiaVecchia(detto) {
  const tipo = detto?.type;
  if (tipo !== "frontend/get_user_data" && tipo !== "frontend/set_user_data") return false;
  if (!String(detto?.key || "").startsWith(CHIAVE_VECCHIA)) return false;
  const numero = Number(detto?.id);
  return !Number.isFinite(numero) || numero < NUMERO_MODERNO;
}

/* L'allegato come arriva dall'app: il file in base64 dentro il messaggio —
 * sul filo passa testo — e qui torna byte, una volta sola. Quello che non
 * e' base64 non e' un file. */
export function unAllegato(detto) {
  const testo = typeof detto.byte === "string" ? detto.byte.replace(/\s+/g, "") : "";
  if (!testo || !/^[A-Za-z0-9+/]+=*$/.test(testo)) return null;
  const byte = Buffer.from(testo, "base64");
  if (byte.length === 0) return null;
  return {
    nome: typeof detto.nome === "string" ? detto.nome.slice(0, 120) : "allegato",
    tipo: typeof detto.tipo === "string" ? detto.tipo.slice(0, 60) : "",
    byte: new Uint8Array(byte.buffer, byte.byteOffset, byte.byteLength),
  };
}

export function si(id, result) {
  return { id, type: "result", success: true, result };
}

/* Il codice di Home Assistant non e' il codice del ponte.
 *
 * `unknown_command` vuol dire una cosa sola: «chi ha ricevuto questa domanda
 * non la conosce». Il ponte lo usa per le domande che arrivano a LUI e che non
 * sa fare, e l'app lo traduce cosi': «gdahome in casa e' piu' vecchio
 * dell'app, aggiorna l'add-on».
 *
 * Ma il ponte, per rispondere, fa a sua volta delle domande a Home Assistant,
 * e anche Home Assistant risponde `unknown_command` per quello che non
 * conosce. Rilanciando quel codice al telefono si cambiava chi aveva ricevuto
 * la domanda — era Home Assistant, non il ponte — e l'app mandava ad
 * aggiornare la cosa sbagliata.
 *
 * Dal campo, sulla schermata Zigbee con l'add-on aggiornato: «da un messaggio
 * di aggiornare ma in realta' e' tutto aggiornato», con la scheda ZHA piena a
 * tre centimetri dall'avviso. Aveva ragione, e a sbagliare era il codice.
 *
 * Questa e' la regola, e sta in un posto solo: un comando che il ponte ha
 * riconosciuto ed eseguito non puo' rispondere «non lo conosco», qualunque
 * cosa sia andata storta dentro. */
export function codiceDelPonte(errore, invece) {
  const suo = String(errore?.code || "").trim();
  return !suo || suo === "unknown_command" ? invece : suo;
}

export function no(id, code, message) {
  return { id, type: "result", success: false, error: { code, message } };
}

export class Commissioni {
  constructor({
    casa,
    registro,
    plancia = null,
    plance = null,
    configurazione = null,
    catalogo = null,
    foto = null,
    fotoDiCasa = null,
    modelli3d = null,
    /* Le foto della cornice del tablet a muro (`le-foto-del-riposo.js`). */
    fotoDelRiposo = null,
    segnalazioni = null,
    chat = null,
    /* Se questo Home Assistant e' di chi installa. Solo un si' o un no: il
     * codice del cruscotto non passa di qui, e non deve. Sta nelle opzioni
     * dell'add-on, e di li' non si muove: chi guarda questa risposta sa **che**
     * questa casa e' di un installatore, non con che cosa si aprirebbe il suo
     * cruscotto. */
    installatore = false,
    /* E se e' quello di chi **tiene** il quadro. Stessa regola: un si' o un no,
     * e la chiave della gestione non passa di qui. */
    gestore = false,
    /* I due codici scritti nella scheda dell'add-on. Non servono al ponte per
     * niente: servono a **non farli ribattere**. Il perche' sta su `_ilQuadro`. */
    chiaveDelCruscotto = "",
    chiaveDellaGestione = "",
    /* Chi c'e' in questa casa, e chi la amministra. Serve a una domanda sola —
     * `_ilQuadro` — e il perche' sta li'. */
    utenti = null,
    spegnimento = null,
    /* I viaggi pianificati di gdanav (`viaggi.js`). Si mettono anche dopo:
     * hanno bisogno delle notifiche, che nascono dopo le commissioni. */
    viaggi = null,
    /* I fornitori di energia (`fornitori.js`). */
    fornitori = null,
    /* La ricarica di notte (`ricarica-di-notte.js`): nasce dopo, come i
     * viaggi, perche' legge la casa dallo specchio delle notifiche. */
    ricaricaDiNotte = null,
    /* Internet caduto (`internet-caduto.js`): nasce dopo, come la ricarica. */
    internetCaduto = null,
    modiDellaCasa = null,
    storicoDelClima = null,
    /* Le automazioni (`automazioni.js`): nascono dopo per la stessa ragione,
     * leggono la casa dallo specchio delle notifiche. */
    automazioni = null,
    /* La rete Zigbee di questa casa. Che poi una rete ci sia o no lo dice lui,
     * rispondendo `quale: ""`: i comandi `ponte/zigbee/` sono di questo ponte
     * comunque — sono nel suo nome — e non si mandano a Home Assistant, che
     * non saprebbe cosa farsene. E' l'app a non disegnare la voce nel menu
     * quando la risposta e' «nessuna»: una porta che non si apre e' peggio di
     * una porta che non c'e'. */
    zigbee = null,
    aggiornamenti = null,
    /* L'avviso del Marketplace per l'utente di GdAHome. Senza, nasce dalla
     * casa: e' solo due domande a Home Assistant. */
    marketplace = null,
    /* L'anagrafe della casa — di chi e' ogni entita', e come si chiama quel
     * qualcuno. E' la stessa che legge il rapporto, e la tiene `registri.js`:
     * una sola, per non leggere due volte la stessa cosa pesante. */
    registri = null,
    /* L'indirizzo dei punti (`indirizzi.js`): la via dell'auto fuori casa. */
    indirizzi = null,
    /* Lo sport seguito in casa (`sport.js`): calcio, Formula 1, MotoGP. */
    sport = null,
    /* I prezzi dei distributori (`carburanti.js`): gli elenchi del Ministero. */
    carburanti = null,
    ritorno = null,
    /* Le licenze di questa casa (`licenze.js`). Senza — un ponte sul banco, o
     * le prove di ieri — nessun limite, e `ponte/licenza/stato` dice che le
     * licenze sono spente. */
    licenze = null,
    /* La musica della casa da ascoltare in auto (`musica-della-casa.js`). */
    musica = null,
    /* Il go2rtc di casa, per il video senza giri (`go2rtc.js`). Senza, o con
     * la casella vuota, le telecamere fanno la strada di sempre. */
    go2rtc = null,
    scarica = scaricaDavvero,
    insieme = INSIEME,
  } = {}) {
    this.casa = casa;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    /* La plancia dentro l'add-on, e la sua configurazione. Senza — un ponte
     * sul banco, senza la cartella — i file si chiedono a Home Assistant,
     * dove ci sarebbero solo con l'integrazione. */
    this.plancia = plancia;
    /* Quali plance ci sono: i file sono gli stessi per tutte, e questo dice
     * quante sono, come si chiamano e in quale cassetto tiene la sua
     * configurazione ognuna (`plance.js`). */
    this.plance = plance;
    this.installatore = Boolean(installatore);
    /* E se questo Home Assistant e' quello di chi **tiene** il quadro. Una
     * casa sola al mondo, e la voce nell'app compare li' e in nessun'altra —
     * come `installatore`, e per lo stesso motivo: una porta che non si apre
     * e' peggio di una porta che non c'e'. */
    this.gestore = Boolean(gestore);
    this.chiaveDelCruscotto = String(chiaveDelCruscotto || "");
    this.chiaveDellaGestione = String(chiaveDellaGestione || "");
    this.indirizzi = indirizzi;
    this.sport = sport;
    this.carburanti = carburanti;
    this.utenti = utenti;
    this.configurazione = configurazione;
    /* Il catalogo delle integrazioni e le foto: le altre due cose che la
     * plancia chiedeva all'integrazione. */
    this.catalogo = catalogo;
    this.foto = foto;
    /* Quelle che stanno gia' in Home Assistant, in sola lettura: chi ha una
     * casa da qualche anno le ha li', e le sceglieva da li'. */
    this.fotoDiCasa = fotoDiCasa;
    /* I modelli 3D della Casa 3D fatti con un altro programma (#440). */
    this.modelli3d = modelli3d;
    /* E le foto della cornice del tablet a muro, che non escono di casa. */
    this.fotoDelRiposo = fotoDelRiposo;
    /* Le segnalazioni dell'app, che passano dal centralino di gdahome. */
    this.segnalazioni = segnalazioni;
    /* E le stesse, scritte dalla finestra della plancia in Home Assistant:
     * un traduttore fra i due vocabolari, sopra lo stesso archivio. Due
     * strade, un elenco — se no una segnalazione scritta da Home Assistant
     * nell'app non si vedrebbe, e sarebbe la stessa casa che racconta due
     * storie. */
    this.dallaPlancia = new SegnalazioniDellaPlancia({ segnalazioni, registro: this.registro });
    /* La chat di assistenza della plancia, che passa dal centralino della
     * dashboard: e' la sua, e nell'app il mestiere dell'integrazione lo fa il
     * ponte. */
    this.chat = chat;
    /* Il conto alla rovescia del clima, che nell'integrazione sta in Home
     * Assistant e qui sta nel ponte. */
    this.spegnimento = spegnimento;
    this.viaggi = viaggi;
    this.fornitori = fornitori;
    /* E la ricarica di notte, che nasce dopo per la stessa ragione. */
    this.ricaricaDiNotte = ricaricaDiNotte;
    this.internetCaduto = internetCaduto;
    this.modiDellaCasa = modiDellaCasa;
    this.storicoDelClima = storicoDelClima;
    this.automazioni = automazioni;
    this.zigbee = zigbee;
    this.registri = registri;
    /* Cosa c'e' da aggiornare, e i due tasti per farlo. In Home Assistant si
     * vede da una pagina che chi usa l'app non apre piu'. */
    this.aggiornamenti = aggiornamenti;
    this.marketplace =
      marketplace ?? (casa ? new AvvisoDelMarketplace({ casa, registro: this.registro }) : null);
    /* Dove sta questa casa sulla rete di casa: lo sa il Ritorno, che lo
     * chiede al Supervisor. Si mette dopo la costruzione — il Ritorno nasce
     * piu' tardi, che gli serve la porta vera — e dove non c'e' la domanda si
     * sente rispondere «non conosco», come ogni comando che questo ponte non
     * sa fare. */
    this.ritorno = ritorno;
    this.licenze = licenze;
    this.musica = musica;
    this.go2rtc = go2rtc;
    this.scarica = scarica;
    this.insieme = insieme;
    this._inCorso = 0;
    this._coda = [];
  }

  /* E' una cosa che fa il ponte, o va in Home Assistant? */
  riconosce(detto) {
    const tipo = detto?.type;
    if (typeof tipo !== "string") return false;
    if (tipo.startsWith("ponte/")) return true;
    /* Chi sta guardando lo dice sempre il ponte: a Home Assistant questa
     * domanda direbbe «l'add-on», per chiunque. */
    if (tipo === CHI_SONO) return true;
    if (tipo === CONFIG_GET || tipo === CONFIG_SET || tipo === CONFIG_RESTORE)
      return Boolean(this.configurazione);
    if (tipo === CATALOGO) return Boolean(this.catalogo);
    if (this.fornitori?.riconosce(tipo)) return true;
    if (tipo === FOTO_ELENCO || tipo === FOTO_CARICA) return Boolean(this.foto);
    if (tipo === CHAT_STATO || tipo === CHAT_FILO || tipo === CHAT_MANDA || tipo === CHAT_DIMENTICA)
      return Boolean(this.chat);
    /* E la coda di chi risponde: la fa lo stesso ponte, e se la chat non c'e'
     * non e' roba sua. Che poi la chiave ci sia o no lo dice la chat, con una
     * frase — qui si decide solo chi risponde a questo comando. */
    if (DI_CHI_RISPONDE.has(tipo)) return Boolean(this.chat);
    if (tipo === TIMER_ELENCO || tipo === TIMER_METTI || tipo === TIMER_TOGLI)
      return Boolean(this.spegnimento);
    /* Le segnalazioni della plancia: sono sempre sue, anche quando non ci sono
     * segnalazioni accese. Chi le chiama e' la finestra della plancia, e
     * quello che deve sentirsi dire — «passano», «qui non si fa», «manca il
     * centralino» — e' questo ponte a saperlo. */
    if (tipo.startsWith("dashboardmodern/tickets/")) return true;
    return Boolean(this.configurazione) && eLaCopiaVecchia(detto);
  }

  /* La risposta a un messaggio riconosciuto, nella forma di Home Assistant.
   * Non solleva mai: un errore e' una risposta con `success: false`, come
   * farebbe Home Assistant per un comando andato storto. */
  /* `chiChiede` e' chi sta dall'altra parte del filo, quando si sa: il
   * telefono che ha aperto il filo — e quindi l'utente di Home Assistant a cui
   * quel telefono e' intestato — oppure l'utente che sta guardando la plancia
   * dentro Home Assistant.
   *
   * Serve a una cosa: le plance che si riservano a qualcuno non devono
   * comparire a chi non le vede. Senza questa riga il QR abbinerebbe un
   * telefono che poi chiede l'elenco e se lo prende tutto — e «chi la vede»
   * varrebbe solo dentro Home Assistant.
   *
   * `null` o vuoto vuol dire «non si sa chi chiede», e chi non si sa vede
   * tutto: e' come sono i telefoni abbinati prima di oggi.
   *
   * `puoAmministrare` e' un'altra domanda, e la decide chi sta sul filo
   * (`ponte.js`, `cucitura.js`): se chi chiede puo' fare le cose da
   * amministratore. Vale solo se e' `true`: chi non lo dice, non lo puo'. */
  /* `dalTelefono` dice che chi chiede e' l'app — un telefono, o gdahome in un
   * browser — e non la plancia servita dentro Home Assistant. Serve a una
   * regola sola, quella di gdahome Base: all'app si serve solo la plancia
   * principale. Dentro Home Assistant le plance stanno fra le Dashboard, e
   * quelle le governa Home Assistant. */
  /* `diProva` dice che chi chiede e' un telefono entrato col codice della
   * casa di prova (`ponte.js`). Serve solo alle licenze: vedi `_laLicenza`. */
  async rispondi(
    detto,
    {
      chiChiede = "",
      amministra = null,
      puoAmministrare = false,
      dalTelefono = false,
      diProva = false,
      /* Un ospite (`ospiti.js`): i suoi limiti, sopra quelli del suo utente. */
      ospite = null,
      /* Chiede il ponte stesso (`index.js`), non un filo: nessuno da fuori
       * puo' metterlo, perche' le opzioni non arrivano dal messaggio. */
      dalPonte = false,
    } = {},
  ) {
    const id = detto?.id ?? null;
    const tipo = detto?.type;
    if (SOLO_CHI_AMMINISTRA.has(tipo) && puoAmministrare !== true) {
      return no(id, "unauthorized", "questo lo fa solo chi amministra la casa");
    }
    /* Un ospite guarda e comanda, ma non cambia la casa: la configurazione
     * delle plance e le foto restano di chi ci abita, anche se l'utente che
     * ha addosso le potrebbe toccare (`ospiti.js`). */
    if (ospite && (tipo === CONFIG_SET || tipo === CONFIG_RESTORE || tipo === FOTO_CARICA)) {
      return no(id, "unauthorized", "un ospite non cambia la configurazione della casa");
    }
    /* SOLO CHI E' ENTRATO. Un filo senza un utente di Home Assistant — un
     * telefono abbinato prima che i telefoni si intestassero a qualcuno, o
     * una pagina di cui l'ingress non ha detto chi e' — puo' solo disegnare
     * la plancia aperta a tutti e sapere chi e' (cioe' nessuno: il segnale per
     * riabbinarsi). Ogni altra commissione — leggere i registri, la chat, le
     * foto, gli aggiornamenti, scrivere la configurazione — e' per chi e'
     * entrato col suo utente. Si nega per difetto: una commissione nuova e'
     * chiusa finche' qualcuno non la apre qui, apposta. */
    if (
      dalPonte !== true &&
      !String(chiChiede || "").trim() &&
      !PER_CHI_NON_E_ENTRATO(tipo, detto)
    ) {
      return no(id, "unauthorized", "per questo entra col tuo utente: riabbina questo telefono");
    }
    /* Base: la plancia principale e basta, dall'app e anche dentro Home
     * Assistant, dove fra le Plance resta solo lei (`plance-in-casa.js`).
     * Con le licenze spente e' sempre falso, e tutto va com'e' sempre andato. */
    const soloLaPrima = this._limitata();
    if (tipo === TIPO) return this._http(detto, chiChiede, amministra, puoAmministrare, ospite);
    if (tipo === TIPO_MOLTI) return this._molti(detto, chiChiede, amministra);
    if (tipo === TIPO_PLANCIA) return this._laPlancia(detto, chiChiede, amministra, soloLaPrima);
    if (PLANCE.has(tipo)) return this._lePlance(detto, chiChiede, amministra, soloLaPrima);
    if (LICENZA.has(tipo)) return this._laLicenza(detto, { diProva });
    if (typeof tipo === "string" && tipo.startsWith("ponte/chat/")) return this._chatDellApp(detto);
    if (tipo === IL_QUADRO)
      return this._ilQuadro(detto, chiChiede, amministra, puoAmministrare, ospite, soloLaPrima);
    if (typeof tipo === "string" && tipo.startsWith("ponte/segnalazioni/"))
      return this._segnalazioni(detto);
    /* Cosa ha capito l'assistente della casa, per il config («Cosa c'e' in
     * casa»): solo chi amministra, perche' vale per tutta la casa. */
    if (typeof tipo === "string" && tipo.startsWith("ponte/casa-capita/")) {
      if (puoAmministrare !== true)
        return no(id, "unauthorized", "questo lo fa solo chi amministra la casa");
      if (!this.notifiche) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.notifiche.casaCapita(detto);
    }
    /* La prova degli Echo dal config («Dillo anche su Alexa»): fa parlare
     * gli Echo di casa, quindi solo chi amministra. Torna solo «fatto» o un
     * no: nessuno stato della casa esce di qui. */
    if (tipo === "ponte/alexa/prova") {
      if (puoAmministrare !== true)
        return no(id, "unauthorized", "questo lo fa solo chi amministra la casa");
      if (!this.notifiche) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.notifiche.provaAlexa(detto);
    }
    /* Il messaggio della Home (`messaggio-di-casa.js`): SOLO CHI E' ENTRATO.
     * Chi scrive lo dicono l'ingress di Home Assistant o il telefono
     * abbinato; senza un nome si risponde di no e non parte niente. Dalla
     * plancia arrivano la frase e le scelte; quali Echo esistono e chi e' di
     * casa li controlla il ponte. Esce solo l'elenco di chi puo' ricevere —
     * id e nome, a chi e' gia' di casa — e quanti l'hanno avuto: nel ponte
     * non si vede nulla e del messaggio non resta niente. */
    if (tipo === MESSAGGIO_CHI || tipo === MESSAGGIO_MANDA) {
      if (!String(chiChiede || "").trim())
        return no(id, "unauthorized", "i messaggi li manda chi e' entrato");
      if (!this.notifiche) return no(id, "unknown_command", `non conosco ${tipo}`);
      if (tipo === MESSAGGIO_CHI)
        return si(id, { persone: await this.notifiche.chiPuoRicevere(chiChiede) });
      return this.notifiche.mandaUnMessaggio(detto, chiChiede);
    }
    /* L'origine del pannello a muro (`plancia-a-muro.js`, `MURO_FONTE`): SOLO
     * CHI E' ENTRATO e vede il pannello. Torna solo quello che il pannello
     * mostra, senza codici: vedi `_laFonteDelMuro`. E il codice di un tasto
     * dell'antifurto lo controlla il ponte: vedi `_ilCodiceDelMuro`. */
    /* Il video dritto da go2rtc (`go2rtc.js`): SOLO CHI E' ENTRATO e vede le
     * telecamere, con le stesse quattro promesse delle altre strade (`_http`).
     * Dal ponte passa solo la trattativa — due testi — e non resta niente. */
    if (tipo === GO2RTC_STATO || tipo === GO2RTC_OFFERTA)
      return this._go2rtc(detto, chiChiede, amministra, puoAmministrare, ospite);
    if (tipo === MURO_FONTE) return this._laFonteDelMuro(detto, chiChiede, amministra, soloLaPrima);
    if (tipo === MURO_CODICE)
      return this._ilCodiceDelMuro(detto, chiChiede, amministra, soloLaPrima);
    /* Le notifiche semplici ed elaborate (`notifiche.js`) non hanno comandi
     * di qui: le loro domande — `ponte/notifiche/*` — arrivano solo da un
     * telefono abbinato e intestato a un utente di Home Assistant
     * (`ponte.js`), e ognuno legge e scrive soltanto le impostazioni del suo
     * telefono: lo stile («Come le vuoi»), le voci su misura e la prova di una
     * voce (`ponte/notifiche/prova` con `tipo`, numeri d'esempio). Un utente
     * senza nome non ha niente da chiedere, e nel ponte non si vede nulla:
     * nessuna pagina, nessuna console.
     *
     * Quello che queste notifiche usano della casa sta in casa: i conti
     * dell'energia (`l-energia-di-casa.js`, `/data/energia-di-casa.json`, solo
     * numeri), gli UPS e l'antifurto su misura letti dalla configurazione
     * della plancia. L'unica cosa che esce e' la foto di una telecamera per
     * la notifica di un movimento o dell'antifurto: solo per i telefoni che
     * hanno scelto le notifiche **elaborate**, solo della telecamera che a
     * quell'utente si mostra, chiusa con la chiave delle notifiche di quel
     * telefono (`spinta.js`), e solo verso il centralino, che la tiene dieci
     * minuti e la da' una volta. Con le semplici nessuna foto lascia la casa.
     *
     * I tasti nuovi (spegni sirena, disinserisci, inserisci col modo su
     * misura) sono comandi preparati dal ponte per quella notifica e quel
     * telefono, come gli altri tasti: il telefono dice solo quale tasto.
     *
     * `ponte/auto/ricariche-di-casa` (il costo dei viaggi di GdANav dentro
     * GdAHome) passa per la stessa porta e con le stesse regole: **solo da
     * un telefono abbinato con un utente** di Home Assistant — senza,
     * `unauthorized` — in sola lettura, e nel ponte non si vede nulla. Dice,
     * per ogni auto della plancia, l'ultima ricarica a casa (anche a pezzi,
     * anche in corso): quando, da che percentuale a quale, i kWh, quanti col
     * sole e gli euro di rete. E due cose per quando quella non basta: il
     * prezzo della rete di casa (`prezzo.euroAlKwh`, la media sulla
     * settimana della tariffa della plancia; `null` se non c'e') e i nomi
     * delle auto di cui la casa segue la ricarica (`auto`). Niente entita',
     * niente altro.
     *
     * `ponte/energia/giornata` (la pagina «La tua giornata» dell'app) passa
     * per la stessa porta: solo da un telefono abbinato **con un utente** di
     * Home Assistant — senza, `unauthorized` — e che ha la plancia di casa
     * (chi ne ha un'altra: `forbidden`, perche' la giornata racconta tutta la
     * casa); risponde in sola lettura coi
     * numeri del taccuino dell'energia (sole, casa, rete, ora per ora, chi ha
     * consumato di piu' col nome che gli ha dato la plancia, i sette giorni
     * prima, il cielo di domani). Niente entita', niente dati di altri
     * telefoni, e nel ponte non si vede nulla: nessuna pagina, nessuna
     * console, niente che esca di casa.
     *
     * La stessa risposta porta anche il resto della giornata, dal diario
     * della casa (`la-giornata-di-casa.js`, `/data/giornata-di-casa.json`):
     * il clima delle stanze ora per ora e fuori, il riscaldamento (minuti
     * acceso, comfort, finestre aperte), il solare termico (collettore,
     * bollitore, pompa, resistenza, pressione), l'auto (le ricariche con la
     * quota di sole e gli euro, i viaggi dalla batteria che scende, i
     * chilometri dall'odometro o stimati), l'acqua, il gas e l'irrigazione,
     * gli eventi della giornata, i conti (porte, automazioni, avvisi), il
     * mese, il confronto con ieri, la settimana e il mese prima, le cose da
     * sistemare e «In breve»; e i soldi del sole ceduto (col prezzo di
     * cessione scritto nella plancia), il prezzo di ogni fascia usata, la
     * batteria di casa (caricata, usata, massimo, stasera), la massima e il
     * consiglio per domani. Gli stessi dati Home Assistant che il ponte
     * legge gia' per le notifiche, annotati in casa: nessun nome di persona
     * (gli eventi dicono «Prima persona sveglia», «qualcuno», e ogni testo
     * passa dal filtro dei nomi), nessuna entita', nessun dato di altri
     * telefoni. Li usano **solo gli utenti loggati** — un telefono abbinato
     * e intestato a un utente di Home Assistant — e nella pagina web del
     * ponte non si vede niente di tutto questo: nessuna pagina, nessuna
     * console, nessun server di fuori.
     *
     * Premium (lo stesso criterio di `automazioni.js`: gdahome Premium, o
     * licenze spente). In Base al telefono arrivano **solo gli avvisi di
     * sicurezza** — fumo, gas, allagamento, monossido, antifurto scattato,
     * campanello — e la prova (`arrivaInBase` in `notifiche.js`), semplici e
     * senza foto della telecamera; il riepilogo della sera non esiste (le
     * righe che un telefono aveva messo «nel riepilogo» non partono) e
     * `ponte/energia/giornata` risponde `premium-richiesto`. Con Premium chi
     * il riepilogo l'ha spento ha «🔋 Batterie da cambiare», semplice, una
     * volta al giorno all'ora del riepilogo, coi dispositivi di casa e la
     * loro carica (non i telefoni ne' gli orologi, che sono di qualcuno);
     * chi lo riceve le trova dentro il riepilogo, senza doppioni. I tasti
     * del riepilogo sono «Apri la giornata» (`giornata`) e «OK» (`ok`). `ponte/notifiche/stato` dice `premium: bool`, cosi' l'app
     * mette il lucchetto dove serve; gli acquisti si fanno solo dalle app
     * sugli store, mai di qui.
     *
     * Le notifiche di Home Assistant anche in GdAHome
     * (`notifiche-di-home-assistant.js`) passano per la stessa porta, e anche
     * loro non hanno comandi di qui: `ponte/notifiche/ha/elenco` (le
     * automazioni che mandano notifiche, con a chi vanno, com'e' fatta la
     * notifica, l'ultimo testo arrivato e l'ultima volta che e' partita),
     * `ponte/notifiche/ha/imposta` (accesa o spenta, a quale telefono, le
     * ore di silenzio: per questo telefono) e `ponte/notifiche/ha/proponi`
     * («Proponimi le nuove»). Li usano **solo gli utenti loggati** — un
     * telefono abbinato e intestato a un utente di Home Assistant; senza,
     * `unauthorized` — e nella pagina web del ponte non si vede niente:
     * nessuna pagina, nessuna console. Il ponte legge le configurazioni delle
     * automazioni e degli script che chiamano (`automation/config`,
     * `script/config`) e ascolta `automation_triggered`, `call_service` (solo
     * `notify`) e `automation_reloaded`; un tasto premuto torna a Home
     * Assistant come `mobile_app_notification_action`. I telefoni si
     * chiamano col nome che chi li usa ha scritto nell'app, mai coi nomi
     * delle persone di Home Assistant, e il testo di una notifica che va al
     * telefono di un altro lo vede solo chi amministra. Niente di nuovo esce
     * di casa: le buste prendono la strada delle altre notifiche, e la foto
     * (Premium) quella delle elaborate. */
    /* La musica della casa in auto (`musica-della-casa.js`): le radio
     * preferite e le playlist della pagina Musica, con come si suonano fuori
     * casa (`ponte/musica/della-casa`), i brani firmati di un file di Home
     * Assistant (`ponte/musica/flusso`) e «falla partire in casa»
     * (`ponte/musica/in-casa`). SOLO CHI E' ENTRATO (la regola di sopra), e
     * sulla plancia che vede: quella chiesta, se e' fra le sue, se no la
     * principale, se no la prima delle sue. In casa parte solo una voce di
     * quell'elenco: il telefono non sceglie il servizio. Nel ponte non si vede
     * nulla. */
    if (typeof tipo === "string" && tipo.startsWith("ponte/musica/"))
      return this._laMusica(detto, chiChiede, amministra, soloLaPrima);
    /* La ricarica di notte (`ricarica-di-notte.js`): cosa sta facendo la
     * casa con l'auto, in sola lettura. Le impostazioni non passano di qui —
     * stanno nella configurazione della plancia, con le sue regole. */
    if (tipo === "ponte/ricarica-notte/stato") {
      if (!this.ricaricaDiNotte) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.ricaricaDiNotte.rispondi(detto, { utente: chiChiede });
    }
    /* Internet caduto (`internet-caduto.js`): cosa sta facendo la casa con
     * la rete, e il tasto «Riavvia ora» (solo chi amministra: stacca la rete
     * a tutta la casa). Le impostazioni stanno nella plancia. */
    if (tipo === "ponte/internet-caduto/stato" || tipo === "ponte/internet-caduto/riavvia") {
      if (!this.internetCaduto) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.internetCaduto.rispondi(detto, { utente: chiChiede });
    }
    /* I modi della casa (`i-modi-della-casa.js`): l'ultima volta che la casa
     * ha fatto qualcosa da sola all'inserimento dell'antifurto, e l'arrivo
     * col navigatore (la casa fa il rientro, se la plancia lo vuole). Le
     * regole stanno nella configurazione della plancia: da qui non si
     * cambiano. Il codice della centrale per la Notte automatica si scrive
     * qui, solo da chi amministra (`SOLO_CHI_AMMINISTRA`), e non si rilegge. */
    if (
      tipo === "ponte/modi-della-casa/stato" ||
      tipo === "ponte/modi-della-casa/arrivo" ||
      tipo === "ponte/modi-della-casa/codice"
    ) {
      if (!this.modiDellaCasa) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.modiDellaCasa.rispondi(detto, { utente: chiChiede, puoAmministrare });
    }
    /* Lo storico del clima (`storico-del-clima.js`): i giorni che il ponte ha
     * messo da parte per il report del clima, in sola lettura e solo a chi
     * ha un nome sul filo. */
    if (tipo === "ponte/clima/storico") {
      if (!this.storicoDelClima) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.storicoDelClima.rispondi(detto, { utente: chiChiede });
    }
    /* Lo storico dell'energia (Energia 2.0): i giorni che il taccuino
     * dell'energia (`l-energia-di-casa.js`) tiene da parte, per il resoconto
     * del mese della plancia. Sola lettura, solo a chi ha un nome sul filo,
     * come lo storico del clima: si apre subito e non chiede niente a Home
     * Assistant. */
    if (tipo === STORICO_DELL_ENERGIA) return this._loStoricoDellEnergia(detto, chiChiede);
    /* Le automazioni (`automazioni.js`): le esegue Home Assistant, e queste
     * sono le domande della plancia su di loro. Tutte rispondono **solo a chi
     * ha un utente** sul filo — un telefono senza nome, o una pagina che non
     * ha detto chi e', si sente dire `unauthorized` — e nel ponte non si vede
     * niente: non c'e' una pagina, non c'e' una console, e niente esce di
     * casa (si parla solo con Home Assistant).
     *
     *  - `ponte/automazioni/stato`: tutte le automazioni di Home Assistant,
     *    con la stanza, l'ultima volta, il gruppo «Per tipo» e, se ci sta, la
     *    forma della plancia. La configurazione intera arriva solo a chi
     *    amministra Home Assistant. Porta anche le categorie che chi abita ha
     *    salvato in Home Assistant (`config/category_registry/list`, scope
     *    «automation», e `categories.automation` dal registro delle entita':
     *    solo lette, mai scritte, nessuna inventata) e per ognuna un
     *    riassunto in una riga (quando parte, quante condizioni e azioni),
     *    calcolato nel ponte dalla configurazione che gia' legge;
     *  - `ponte/automazioni/salva`, `…/elimina`, `…/rinomina`, `…/duplica`:
     *    scrivono in Home Assistant col segno dell'add-on, e allora vogliono
     *    in piu' **chi amministra Home Assistant** (`puoAmministrare`), che e'
     *    la regola di Home Assistant per la sua pagina delle automazioni, e
     *    gdahome Premium. `salva` riceve la forma della plancia e mai una
     *    configurazione: la scrive il traduttore
     *    (`plancia/src/core/automazioni-ha.js`), coi servizi che sceglie lui,
     *    e una complessa non la sovrascrive;
     *  - `ponte/automazioni/proposte` e `…/proposte/scarta`: le proposte
     *    calcolate in casa e il «No, grazie», che scrive solo nella memoria
     *    dell'add-on.
     *
     * Accendere, spegnere ed eseguire non passano di qui: sono servizi di
     * Home Assistant, chiamati come tutti gli altri. */
    if (COMANDI_DELLE_AUTOMAZIONI.includes(tipo)) {
      if (!this.automazioni) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.automazioni.rispondi(detto, {
        utente: chiChiede,
        amministra: puoAmministrare === true,
      });
    }
    /* Le integrazioni, i dispositivi e gli aiutanti di Home Assistant
     * (`integrazioni.js`, `aiutanti.js`): la sezione Dispositivi e la voce
     * Aiutanti dell'app. **Solo dall'app** (`dalTelefono`: un telefono, o
     * gdahome nel browser — la plancia dentro Home Assistant queste pagine le
     * ha gia' in Home Assistant), **solo da chi amministra Home Assistant**
     * (`puoAmministrare`: e' la regola di Home Assistant per la sua pagina
     * Dispositivi e servizi, e il segno dell'add-on non deve diventare la
     * porta di servizio di chi li' non entra) e **solo con GdAHome Premium**.
     * Il resto si sente dire `unauthorized` o `premium-richiesto`.
     *
     * Nel ponte non si vede niente: nessuna pagina, nessuna console. Niente
     * esce di casa — si parla solo con Home Assistant — e quello che si
     * scrive in una procedura guidata (un indirizzo, una password del
     * dispositivo) passa a Home Assistant e basta: non si tiene e non va nei
     * registri. Ricaricare, disattivare ed eliminare una voce sono le stesse
     * porte della pagina di Home Assistant; eliminare vuole la conferma. */
    /* La centrale Tecnoalarm dal Config della Sicurezza
     * (`centrale-tecnoalarm.js`): installare un'integrazione, riavviare Home
     * Assistant, collegare la centrale d'allarme. Solo chi amministra e mai un
     * ospite — cambia la casa intera — ma anche dalla plancia dentro Home
     * Assistant e senza Premium: e' la Sicurezza, e si configura da li'. */
    if (COMANDI_TECNOALARM.includes(tipo) || COMANDI_ANTIFURTO.includes(tipo)) {
      if (puoAmministrare !== true || ospite)
        return no(id, "unauthorized", "la centrale d'allarme la aggiunge chi amministra la casa");
      /* Le altre marche (`ponte/antifurto/*`): la stessa cosa, per
       * l'integrazione `gdahome_antifurto`. */
      const centrale = COMANDI_ANTIFURTO.includes(tipo) ? this.antifurto : this.tecnoalarm;
      if (!centrale) return no(id, "unknown_command", `non conosco ${tipo}`);
      return centrale.rispondi(detto);
    }
    /* L'integrazione GdANav dal Config di «Auto e viaggi» (`ponte/gdanav/*`):
     * le stesse regole — cambia la casa intera, quindi solo chi amministra e
     * mai un ospite — anche dalla plancia dentro Home Assistant e senza
     * Premium: l'integrazione e' gratis, il Premium di GdANav sta nell'app. */
    if (COMANDI_GDANAV.includes(tipo)) {
      if (puoAmministrare !== true || ospite)
        return no(id, "unauthorized", "l'integrazione GdANav la aggiunge chi amministra la casa");
      if (!this.gdanav) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.gdanav.rispondi(detto);
    }
    /* GdAAuto dal Config di «Auto e viaggi» (`ponte/gdaauto/*`): le stesse
     * regole di GdANav — solo chi amministra, mai un ospite, anche dalla
     * plancia dentro Home Assistant e senza Premium: l'integrazione e'
     * gratis. */
    if (COMANDI_GDAAUTO.includes(tipo)) {
      if (puoAmministrare !== true || ospite)
        return no(id, "unauthorized", "l'integrazione GdAAuto la aggiunge chi amministra la casa");
      if (!this.gdaauto) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.gdaauto.rispondi(detto);
    }
    /* «Integrazioni», la prima pagina del Config (`ponte/collega/*`): le
     * stesse regole delle nostre integrazioni qui sopra, anche dalla plancia
     * dentro Home Assistant. Guardare e' libero; per aggiungere una marca di
     * Home Assistant il Premium lo guarda lei (`collega.js`). */
    if (COMANDI_COLLEGA.includes(tipo)) {
      if (puoAmministrare !== true || ospite)
        return no(id, "unauthorized", "le integrazioni le gestisce chi amministra la casa");
      if (!this.collega) return no(id, "unknown_command", `non conosco ${tipo}`);
      if (tipo === "ponte/collega/logo")
        return this._logoDellIntegrazione(detto, { chiChiede, amministra, puoAmministrare });
      return this.collega.rispondi(detto);
    }
    /* I processori audio dal Config del pannello a muro (`ponte/audio/*`):
     * le stesse regole — un'integrazione in piu' cambia la casa intera,
     * quindi solo chi amministra e mai un ospite. */
    if (COMANDI_AUDIO.includes(tipo)) {
      if (puoAmministrare !== true || ospite)
        return no(id, "unauthorized", "il processore audio lo aggiunge chi amministra la casa");
      if (!this.audio) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.audio.rispondi(detto);
    }
    if (COMANDI_DELLE_INTEGRAZIONI.includes(tipo) || COMANDI_DEGLI_AIUTANTI.includes(tipo)) {
      const chi = COMANDI_DEGLI_AIUTANTI.includes(tipo) ? this.aiutanti : this.integrazioni;
      if (!chi) return no(id, "unknown_command", `non conosco ${tipo}`);
      const quale = {
        utente: chiChiede,
        amministra: puoAmministrare === true,
        dalTelefono: dalTelefono === true,
      };
      /* Il logo di un'integrazione: lo scarica il ponte, perche' il telefono
       * non vada a dire in giro cosa c'e' in casa. Un nome di dominio e basta.
       *
       * Prima **a Home Assistant**: da HA 2026.3 `/api/brands/integration/
       * <dominio>/icon.png` serve il logo che un'integrazione personale porta
       * nella sua cartella `brand/` (GdAAuto, GdANav…), e per le altre lo
       * prende lui dal catalogo. Una casa piu' vecchia risponde di no, e
       * allora si va al catalogo dei marchi come per gli aggiornamenti. */
      if (tipo === "ponte/integrazioni/logo") {
        const vietato = this.integrazioni.vietato(detto, quale);
        if (vietato) return vietato;
        return this._logoDellIntegrazione(detto, { chiChiede, amministra, puoAmministrare });
      }
      return chi.rispondi(detto, quale);
    }
    /* I fornitori di energia: solo chi amministra (lo ha gia' chiesto
     * `SOLO_CHI_AMMINISTRA`, qui sopra), e gli accessi a meta' sono di chi li
     * ha cominciati. */
    if (this.fornitori?.riconosce(tipo)) return this.fornitori.rispondi(detto, { chiChiede });
    /* I viaggi di gdanav: dalla plancia e dal telefono, ognuno coi suoi. */
    if (typeof tipo === "string" && tipo.startsWith("ponte/viaggi/")) {
      if (!this.viaggi) return no(id, "unknown_command", `non conosco ${tipo}`);
      return this.viaggi.rispondi(detto, { utente: chiChiede });
    }
    /* Prima del giro `ponte/zigbee/`, perche' questo non e' un comando
     * alla rete: si chiama cosi' per chi sta dall'altra parte, ma legge
     * i registri e basta. Dentro `_zigbee` un ponte senza rete Zigbee
     * risponderebbe «non conosco» a una domanda a cui sa rispondere. */
    if (tipo === DIMMI_IL_DISPOSITIVO) return this._dimmiIlDispositivo(detto);
    if (typeof tipo === "string" && tipo.startsWith("ponte/zigbee/")) return this._zigbee(detto);
    if (tipo === REGISTRI) return this._registri(detto);
    if (tipo === INDIRIZZO) return this._lIndirizzo(detto);
    if (typeof tipo === "string" && tipo.startsWith(LO_SPORT))
      return this._loSport(detto, chiChiede);
    if (tipo === I_CARBURANTI) return this._iCarburanti(detto, chiChiede);
    if (tipo === CONFIG_REVISIONI)
      return this._revisioni(detto, soloLaPrima, chiChiede, amministra);
    if (tipo === CONFIG_GET || tipo === CONFIG_SET || tipo === CONFIG_RESTORE) {
      /* La configurazione di una plancia che all'app non si serve non le si
       * da' nemmeno da leggere o da scrivere: sarebbe la stessa plancia, per
       * un'altra porta. */
      if (soloLaPrima && (detto?.profile ?? PROFILO_PRINCIPALE) !== PROFILO_PRINCIPALE) {
        return no(id, "premium-richiesto", "con GdAHome Base l'app vede la plancia principale");
      }
      /* E la configurazione di una plancia riservata a un altro non la legge
       * chi non la vede. L'elenco e l'apertura la nascondevano gia'; questa
       * porta no, e bastava chiederla per nome. Si risponde come per un
       * profilo vuoto che non c'e': dire «esiste ma non e' tua» sarebbe dire
       * una cosa che non deve sapere. */
      if (this._profiloNascosto(detto?.profile ?? PROFILO_PRINCIPALE, chiChiede, amministra)) {
        return no(id, "not_found", "quella plancia non c'e'");
      }
      /* E scriverla — salvare, ripristinare una revisione, il «Reset totale»
       * che e' un salvataggio col segno `reset` — la puo' solo chi la casella
       * «Utente admin» di quella plancia nomina, quando nomina qualcuno.
       * Amministrare Home Assistant non basta piu': e' il controllo che la
       * pagina faceva da sola nascondendo una linguetta, e una linguetta
       * nascosta si tocca lo stesso (`chi-configura.js`). Leggere resta come
       * prima: la plancia la configurazione la legge per disegnarsi. */
      /* Senza nessun nome nella casella non si aspetta niente: un `await` in
       * piu' qui farebbe passare una lettura arrivata dopo davanti al
       * salvataggio arrivato prima, e la pagina rileggerebbe la copia vecchia. */
      if (
        (tipo === CONFIG_SET || tipo === CONFIG_RESTORE) &&
        this._amministratoriDi(detto?.profile ?? PROFILO_PRINCIPALE).length > 0 &&
        !(await this._puoConfigurare(
          detto?.profile ?? PROFILO_PRINCIPALE,
          chiChiede,
          puoAmministrare,
        ))
      ) {
        return no(
          id,
          "unauthorized",
          "la configurazione di questa plancia la cambia solo l'utente che la amministra",
        );
      }
      return this._configurazione(detto, chiChiede, amministra, soloLaPrima);
    }
    if (tipo === CHI_SONO) return this._chiSono(detto, chiChiede, puoAmministrare, ospite);
    if (COMANDI_DEL_MODELLO.has(tipo))
      return this._ilModello3d(detto, chiChiede, amministra, puoAmministrare);
    if (COMANDI_DEL_RIPOSO.has(tipo)) return this._leFotoDelRiposo(detto, chiChiede, amministra);
    if (tipo === DOVE_TORNARE) return this._doveTornare(detto);
    if (tipo === CATALOGO) return this._catalogo(detto);
    if (tipo === FOTO_ELENCO) return this._elencoDelleFoto(detto);
    if (tipo === FOTO_CARICA) return this._caricaUnaFoto(detto, chiChiede);
    if (tipo === CHAT_STATO || tipo === CHAT_FILO || tipo === CHAT_MANDA || tipo === CHAT_DIMENTICA)
      return this._chat(detto);
    if (DI_CHI_RISPONDE.has(tipo)) return this._laConsoleDellaChat(detto);
    if (tipo === TIMER_ELENCO || tipo === TIMER_METTI || tipo === TIMER_TOGLI)
      return this._timerDelClima(detto, chiChiede);
    if (
      tipo === AGGIORNAMENTI_ELENCO ||
      tipo === AGGIORNAMENTI_INSTALLA ||
      tipo === AGGIORNAMENTI_RIAVVIA ||
      tipo === AGGIORNAMENTI_RIAVVIO ||
      tipo === AGGIORNAMENTI_LOGO ||
      tipo === AGGIORNAMENTI_NOTE
    )
      return this._aggiornamenti(detto, chiChiede, amministra);
    if (tipo === AVVISO_STATO || tipo === AVVISO_ACCETTA)
      return this._lAvvisoDelMarketplace(detto, chiChiede, dalTelefono);
    if (typeof tipo === "string" && tipo.startsWith("dashboardmodern/tickets/"))
      return this._segnalazioniDellaPlancia(detto);
    if (eLaCopiaVecchia(detto)) {
      /* Una risposta innocua, come fa il ponte del pannello: il codice
       * vecchio non resta appeso, e l'unico scrittore resta quello moderno. */
      return si(id, tipo === "frontend/get_user_data" ? { value: null } : null);
    }
    return no(id, "unknown_command", `non conosco ${tipo}`);
  }

  /* Le due mappe dell'anagrafe, per la plancia che le ha chieste.
   *
   * Non si cade mai: senza registri escono vuote, e chi le ha chieste torna a
   * contare le entita' come faceva prima che questa porta esistesse. Un avviso
   * un po' piu' grossolano e' meglio di una plancia che non si apre.
   */
  /* La via di un punto: solo due numeri entrano, solo una via esce. Chi chiede
   * e' gia' entrato (il filo del telefono o la plancia dentro Home
   * Assistant); il punto e' quello che la sua plancia gia' vede. */
  /* I giorni del taccuino dell'energia fra `da` e `a`, e oggi. Senza
   * taccuino (un ponte senza notifiche) non si sa: «non conosco», e la
   * plancia dice che il resoconto lo prepara l'add-on. */
  _loStoricoDellEnergia(detto, chiChiede = "") {
    const id = detto?.id ?? null;
    if (!String(chiChiede || "").trim())
      return no(id, "unauthorized", "lo storico dell'energia lo vede chi e' entrato");
    const taccuino = this.notifiche?.sentinella?.taccuino;
    if (!taccuino?.storico) return no(id, "unknown_command", `non conosco ${detto?.type}`);
    const da = String(detto?.da ?? "").trim();
    const a = String(detto?.a ?? "").trim();
    if ((da && !GIORNO_SCRITTO.test(da)) || (a && !GIORNO_SCRITTO.test(a)))
      return no(id, "invalid_format", "i giorni si scrivono AAAA-MM-GG");
    try {
      return si(id, taccuino.storico(da, a));
    } catch (errore) {
      this.registro?.errore?.(`storico dell'energia: ${errore?.message || errore}`);
      return no(id, "ponte_storico", "non ha funzionato");
    }
  }

  async _lIndirizzo(detto) {
    const id = detto?.id ?? null;
    if (!this.indirizzi) return no(id, "unknown_command", `non conosco ${detto?.type}`);
    const indirizzo = await this.indirizzi.indirizzoDi(detto?.lat, detto?.lon);
    if (!indirizzo) return no(id, "not_found", "di quel punto non si sa l'indirizzo");
    return si(id, { indirizzo });
  }

  /* I distributori vicino ai punti scelti nella plancia, coi prezzi (#621).
   *
   * SOLO CHI E' ENTRATO, come lo sport. I punti restano in casa: gli elenchi
   * si scaricano interi, uguali per tutti, e si cerca qui (`carburanti.js`). */
  async _iCarburanti(detto, chiChiede = "") {
    const id = detto?.id ?? null;
    if (!this.carburanti) return no(id, "unknown_command", `non conosco ${detto?.type}`);
    if (!String(chiChiede || "").trim())
      return no(id, "unauthorized", "i prezzi li vede chi e' entrato");
    const trovati = await this.carburanti.vicino({ punti: detto?.punti, km: detto?.km });
    if (!trovati) return no(id, "not_found", "i prezzi adesso non si scaricano");
    return si(id, trovati);
  }

  /* Lo sport seguito in casa: risultati, squadre di un campionato, logo di
   * una squadra.
   *
   * SOLO CHI E' ENTRATO. La domanda la fa la plancia dentro Home Assistant
   * (l'ingress dice chi la guarda) o un telefono abbinato e intestato a un
   * utente; chi non ha un nome riceve un no e il ponte non chiede niente a
   * nessuno. Dalla plancia arrivano solo le scelte — un campionato
   * dell'elenco, il numero di una squadra, «f1», «motogp» — e gli indirizzi
   * li scrive `sport.js`: nel ponte non resta e non si vede nulla, e fuori
   * escono solo domande uguali per tutti («la Serie A», «la squadra 110»). */
  async _loSport(detto, chiChiede = "") {
    const id = detto?.id ?? null;
    const tipo = detto?.type;
    if (!this.sport) return no(id, "unknown_command", `non conosco ${tipo}`);
    if (!String(chiChiede || "").trim())
      return no(id, "unauthorized", "lo sport lo vede chi e' entrato");
    try {
      if (tipo === `${LO_SPORT}risultati`) {
        const seguiti = Array.isArray(detto?.seguiti) ? detto.seguiti : [];
        const partita = Date.now();
        const risultati = await this.sport.risultati(seguiti);
        /* La plancia aspetta venticinque secondi: una risposta che ci va
         * vicino si dice nel registro, con quante cose seguite. */
        const quanto = Date.now() - partita;
        if (quanto > 10_000)
          this.registro?.attenzione?.(
            `sport: ${seguiti.length} cose seguite in ${Math.round(quanto / 1000)} s`,
          );
        return si(id, { risultati });
      }
      if (tipo === `${LO_SPORT}squadre`) {
        return si(id, { squadre: await this.sport.squadre(detto?.campionato) });
      }
      if (tipo === `${LO_SPORT}dettaglio`) {
        /* Il dettaglio di una partita o di una sessione toccata nella
         * plancia: si passa solo cosa si e' toccato, e il ponte controlla ogni
         * campo prima di chiederlo fuori. */
        const chiesto = detto?.cosa && typeof detto.cosa === "object" ? detto.cosa : {};
        return si(id, { dettaglio: await this.sport.dettaglio(chiesto) });
      }
      if (tipo === `${LO_SPORT}logo`) {
        const logo = await this.sport.logo(String(detto?.squadra ?? ""));
        return si(id, { stato: 200, tipo: logo.tipo, corpo: logo.base64 });
      }
    } catch (e) {
      this.registro?.attenzione?.(`sport: ${tipo}: ${e?.message || e}`);
      return no(id, "not_found", "lo sport adesso non risponde");
    }
    return no(id, "unknown_command", `non conosco ${tipo}`);
  }

  async _registri(detto) {
    const id = detto?.id ?? null;
    if (!this.registri) return no(id, "unknown_command", `non conosco ${detto?.type}`);
    return si(id, await this.registri.leMappe());
  }

  /* Un dispositivo che c'e' gia', presentato come quelli appena entrati:
   * serve a metterlo nella plancia partendo dall'elenco invece che
   * dall'abbinamento.
   *
   * Senza questo il tasto «Mettilo nella plancia» sarebbe un tasto che si
   * preme e non succede niente: il foglietto «Dove lo metto?» decide la
   * sezione dall'ENTITA' — una lampadina va nelle Luci, un contatto di porta
   * nei Varchi — e di un dispositivo senza entita' non sa dire niente. Le
   * entita' stanno nei registri, che questo ponte legge gia' per il rapporto:
   * nessuna domanda in piu' a Home Assistant.
   */
  async _dimmiIlDispositivo(detto) {
    const id = detto?.id ?? null;
    const quale = String(detto?.dispositivo ?? "").trim();
    if (!quale) return no(id, "not_found", "quale dispositivo?");
    if (!this.registri) return no(id, "unknown_command", `non conosco ${detto?.type}`);
    try {
      const { dispositivi, entita } = await this.registri.chiedi();
      const suo = (Array.isArray(dispositivi) ? dispositivi : []).find(
        (uno) => String(uno?.id ?? "") === quale,
      );
      if (!suo) return no(id, "not_found", "quel dispositivo questa casa non ce l'ha");
      const sue = (Array.isArray(entita) ? entita : []).filter(
        (una) => String(una?.device_id ?? "") === quale,
      );
      return si(id, { dispositivo: comeSiPresenta(suo, sue) });
    } catch (errore) {
      this.registro.attenzione(`zigbee: ${errore?.message || errore}`);
      return no(
        id,
        codiceDelPonte(errore, "zigbee_non_accettato"),
        String(errore?.message || errore),
      );
    }
  }

  /* Se questa casa ha il cruscotto di chi installa, la gestione del quadro, o
   * tutt'e due: le due voci del menu che l'app da sola non puo' sapere.
   *
   * A deciderlo e' il ponte — le due chiavi stanno nelle sue opzioni — e chi
   * non le ha non vede una porta che non si apre. Stessa regola della
   * «Console», e per lo stesso motivo.
   *
   * `dove` e `doveGestione` sono indirizzi del quadro, gli stessi che sa il
   * rapporto: le voci aprono **le pagine che esistono gia'**, non una loro
   * copia rifatta nell'app. Una copia sarebbe un terzo posto dove stanno le
   * stesse regole, e prima o poi i tre direbbero cose diverse.
   *
   * ─── Perche' non rispondeva nessuno ──────────────────────────────────────
   *
   * Questo pezzo stava scritto **dentro la chat**, in mezzo ai comandi
   * `ponte/chat/…`, e li' non ci arriva: il giro manda alla chat solo quello
   * che comincia per `ponte/chat/`, e `ponte/quadro/stato` comincia per
   * `ponte/quadro/`. La domanda veniva riconosciuta — tutto quello che
   * comincia per `ponte/` e' roba nostra — e poi cadeva in fondo, su «non
   * conosco». L'app chiedeva, si sentiva dire di no, e non disegnava niente:
   * «da app non esce il cruscotto ne' installatore ne' gestore». Non era il
   * telefono e non erano le opzioni. Era una risposta scritta in una stanza
   * dove la domanda non entrava.
   *
   * La prova qui sotto la tiene al suo posto: chiede senza chat, che e' il
   * caso che prima falliva. */
  async _ilQuadro(
    detto,
    chiChiede = "",
    amministra = null,
    puoAmministrare = false,
    ospite = null,
    soloLaPrima = false,
  ) {
    /* ─── E il codice, a chi amministra ───────────────────────────────────
     *
     * Il codice sta gia' nella scheda dell'add-on — e' quello che fa esistere
     * la voce — e dentro Home Assistant la pagina non lo richiede: la tessera
     * glielo passa (`ponte/carta/plancia.js`). Nell'app invece la stessa
     * pagina se lo faceva ribattere, perche' l'app aveva solo l'indirizzo.
     * Due volte lo stesso codice, e la seconda e' quella che fa pensare che
     * la prima non abbia funzionato.
     *
     * `amministra === true` e non «chiunque abbia abbinato un telefono»: in
     * Home Assistant quella voce e' `require_admin`, e darla sul filo a chi
     * non amministra vorrebbe dire una porta piu' aperta dall'app che da casa.
     * Di la' di quel codice c'e' l'elenco dei clienti di qualcuno.
     *
     * Chi non amministra — e chi ha abbinato il telefono prima che il ponte
     * sapesse di chi fosse, che qui risponde `null` — la voce continua a
     * vederla e il codice continua a battersela: com'era ieri. Si chiude, non
     * si apre. */
    /* ─── «Non si sa» qui si va a vedere ─────────────────────────────────
     *
     * `amministra` arriva da `amministratoreSubito`, che risponde **dalla
     * memoria**: se l'elenco degli utenti non e' ancora stato chiesto torna
     * `null`. E' voluto — quella risposta sta sulla strada di ogni comando, e
     * non puo' fermarsi ad aspettare Home Assistant.
     *
     * Questa domanda pero' si fa **una volta per collegamento**, nell'istante
     * in cui il filo si alza: cioe' esattamente quando quella memoria e' piu'
     * fredda. Trattare quel `null` come un no voleva dire che il codice non
     * partiva quasi mai, e siccome l'app la domanda non la rifa', quella
     * sessione restava senza. E' successo: riassociato il telefono, la pagina
     * continuava a chiedere il codice.
     *
     * Quindi qui il «non si sa» non si prende per un no: si va a vedere, e
     * aspettare una volta per collegamento non costa niente a nessuno. Chi
     * risponde davvero no resta un no, e un telefono senza utente addosso —
     * abbinato prima che il ponte sapesse di chi fosse — torna `false` da se',
     * senza chiedere niente. */
    /* ─── E il telefono che un utente addosso non ce l'ha ─────────────
     *
     * «Su Home Assistant funziona; da app mi richiede i codici sia
     * installatore che gestore.»
     *
     * `amministra` nasce da `amministratoreSubito(chiChiede)`, e `chiChiede`
     * per un telefono abbinato prima che i telefoni si intestassero a qualcuno
     * e' la stringa vuota: quella funzione la conta per un no, e il codice non
     * partiva. Solo che lo stesso filo, alla dogana, i comandi da
     * amministratore li passa — un telefono senza utente addosso e' stato
     * abbinato con un codice che allora lo fabbricava solo chi amministra, e
     * `_amministra()` in `ponte.js` risponde di si'. Due risposte diverse alla
     * stessa domanda sullo stesso filo, e quella piu' stretta toccava proprio
     * alla cosa che la scheda dell'add-on aveva gia' in mano: le due pagine si
     * aprivano nell'app e chiedevano un codice che era li' da sempre.
     *
     * Quella risposta arriva qui come `puoAmministrare`, ed e' l'unica che il
     * ponte da': si guarda quella. Non apre niente di nuovo — e' lo stesso
     * filo che i comandi riservati li passa gia' — e dentro Home Assistant non
     * cambia nulla, perche' li' «non si sa chi guarda» vale no
     * (`cucitura.js`) e `puoAmministrare` arriva falso.
     *
     * Dopo l'audit di sicurezza un telefono senza utente addosso non
     * amministra piu' (`_amministra` in `ponte.js`): le due risposte restano
     * d'accordo, e tutte e due dicono no. Il codice arriva ai telefoni
     * intestati a chi amministra; un telefono di prima lo riceve dopo essersi
     * riabbinato con un codice fatto da chi amministra. */
    let suo = amministra;
    if (suo !== true && puoAmministrare === true) suo = true;
    if (suo === null && this.utenti?.amministratore) {
      try {
        suo = await this.utenti.amministratore(chiChiede);
      } catch (_errore) {
        /* Home Assistant che non risponde non e' un no e non e' un si': e'
         * un'altra volta. Qui pero' una risposta va data, e fra le due si
         * sceglie quella che non apre niente. */
        suo = false;
      }
    }
    const puo = suo === true;
    return si(detto?.id ?? null, {
      installatore: this.installatore,
      dove: this.installatore ? `${QUADRO_DI_DIFETTO}/console/` : "",
      ...(puo && this.installatore && this.chiaveDelCruscotto
        ? { chiave: this.chiaveDelCruscotto }
        : {}),
      /* E la gestione, che e' l'altra meta' e mancava: il ponte fabbrica gia'
       * la sua voce nella barra di Home Assistant, e nell'app non c'era
       * proprio. Non era rotta — non era mai stata fatta. */
      gestore: this.gestore,
      doveGestione: this.gestore ? `${QUADRO_DI_DIFETTO}/gestore/` : "",
      ...(puo && this.gestore && this.chiaveDellaGestione
        ? { chiaveGestione: this.chiaveDellaGestione }
        : {}),
      /* Se chi guarda amministra Home Assistant: l'app mostra Dispositivi
       * (con le Integrazioni), Aiutanti e Automazioni (col Pianificatore)
       * **solo a lui**. «Devono essere visibili e configurabili solo da
       * admin.» E' la stessa regola che il ponte usa per rispondere a quelle
       * pagine (`puoAmministrare`): il menu non promette una porta che poi
       * non si apre, e la porta resta chiusa anche per chi la cercasse a
       * mano. */
      amministra: puoAmministrare === true,
      /* «Una separazione completa dei ruoli e delle cose che vengono
       * mostrate nell'app.» L'app costruisce il suo menu anche da qui: la
       * plancia che sta mostrando (quella chiesta, se e' fra le sue, se no la
       * prima che vede), le sezioni spente in quella plancia
       * (`sezioni-della-plancia.js`), se chi guarda la puo' configurare, e
       * se e' un ospite. Una voce del menu che porta a una sezione spenta non
       * si mostra; i dati dell'auto non si leggono senza la sezione Auto. */
      ...(await this._laPlanciaDelMenu(
        detto,
        chiChiede,
        amministra,
        puoAmministrare,
        ospite,
        soloLaPrima,
      )),
    });
  }

  async _laPlanciaDelMenu(detto, chiChiede, amministra, puoAmministrare, ospite, soloLaPrima) {
    try {
      const sue = this._lePlanceSue(chiChiede, amministra, soloLaPrima);
      const chiesta = Configurazione.profiloBuono(detto?.profilo) ? detto.profilo : "";
      const profilo =
        sue.find((una) => una.profilo === chiesta)?.profilo ||
        sue[0]?.profilo ||
        (this.plance ? null : PROFILO_PRINCIPALE);
      if (!profilo) return { plancia: null, sezioniSpente: [], ospite: Boolean(ospite) };
      const valori = this.configurazione?.valori
        ? this.configurazione.valori(profilo)
        : this.configurazione?.leggi?.(profilo)?.snapshot?.values || {};
      return {
        plancia: profilo,
        sezioniSpente: [...sezioniSpente(valori)].sort(),
        /* Salvare la configurazione e' di chi amministra Home Assistant
         * (`ponte/config/*`), e dentro la plancia di chi ne e' l'admin: la
         * voce del menu c'e' solo per chi passa tutte e due le porte. */
        puoConfigurare:
          !ospite &&
          puoAmministrare === true &&
          (await this._puoConfigurare(profilo, chiChiede, puoAmministrare)),
        ospite: Boolean(ospite),
      };
    } catch (_errore) {
      return { sezioniSpente: [], ospite: Boolean(ospite) };
    }
  }

  /* Dove ribussare: le stesse tre cose del QR code, dette sul filo.
   *
   * Non e' un segreto e non apre niente: chi chiede ha gia' fatto la stretta
   * di mano, cioe' ha gia' la chiave di questa casa, e con quella chiede a
   * Home Assistant qualunque cosa. Qui si dice soltanto da dove lo si puo'
   * fare piu' in fretta. */
  async _doveTornare(detto) {
    const id = detto?.id ?? null;
    if (!this.ritorno) return no(id, "unknown_command", `non conosco ${detto?.type}`);
    try {
      return si(id, await this.ritorno.cosaDire());
    } catch (errore) {
      /* Il Supervisor che non risponde non e' un guasto di questa casa: il
       * telefono resta dov'e', cioe' sul centralino. */
      this.registro.attenzione(`non so dire dove sta questa casa: ${errore?.message || errore}`);
      return no(id, "unknown_error", "non so dire dove sta questa casa");
    }
  }

  /* Lo spegnimento programmato: le stesse tre risposte dell'integrazione.
   * Un'entita' e' una parola con un punto dentro; i minuti vanno da zero
   * (togli il timer) a settecentoventi, come lo slider. */
  /* SOLO CHI E' ENTRATO, e solo su quello che il timer sa spegnere.
   *
   * Lo spegnimento parte piu' tardi col gettone del Supervisor, e sopravvive
   * a chi l'ha chiesto: un telefono senza utente — abbinato prima che i
   * telefoni si intestassero — poteva programmare un `turn_off` su qualunque
   * entita' della casa (una serratura, un allarme, un interruttore della
   * rete). Adesso serve un utente, e il timer vale per le unita' del clima:
   * i domini che la pagina del clima mette in quella casella. */
  _timerDelClima(detto, chiChiede = "") {
    const id = detto.id ?? null;
    const timer = this.spegnimento;
    if (!timer) return no(id, "unknown_command", `non conosco ${detto.type}`);
    if (!String(chiChiede || "").trim())
      return no(id, "unauthorized", "il timer lo usa solo chi e' entrato");
    try {
      if (detto.type === TIMER_ELENCO) return si(id, { scadenze: timer.scadenze() });
      const entita = typeof detto.entity_id === "string" ? detto.entity_id.trim() : "";
      if (entita.length < 3 || entita.length > 255 || !UN_CLIMA_DA_SPEGNERE.test(entita))
        return no(id, "invalid_format", "entity_id non valido");
      if (detto.type === TIMER_TOGLI) {
        timer.annulla(entita);
        return si(id, { removed: true });
      }
      const minuti = Number(detto.minuti);
      if (!Number.isInteger(minuti) || minuti < 0 || minuti > 720)
        return no(id, "invalid_format", "minuti non validi: da 0 a 720");
      return si(id, { entity_id: entita, scadenza: timer.programma(entita, minuti) });
    } catch (errore) {
      this.registro.errore(`timer del clima andato storto: ${errore?.message || errore}`);
      return no(id, "ponte_timer", "non ha funzionato");
    }
  }

  /* Cosa c'e' da aggiornare in casa, e i due tasti per farlo.
   *
   * Tre comandi e una regola sola: quello che non si sa, non si inventa. Un
   * ponte vecchio non li conosce e risponde «non conosco», che e' la risposta
   * che l'app sa gia' leggere — la sezione resta, e dice che questa casa non
   * sa ancora rispondere invece di girare a vuoto.
   *
   * L'elenco e' una lettura e non cambia niente. Gli altri due fanno partire
   * qualcosa che ci mette minuti e che, meta' delle volte, porta giu' il filo
   * mentre lo fa: `aggiornamenti.js` aspetta poco e risponde «avviato», e a
   * dire com'e' andata ci pensa l'elenco al giro dopo.
   */
  async _aggiornamenti(detto, chiChiede = "", amministra = null) {
    const id = detto?.id ?? null;
    const quali = this.aggiornamenti;
    if (!quali) return no(id, "unknown_command", `non conosco ${detto?.type}`);
    try {
      if (detto.type === AGGIORNAMENTI_ELENCO)
        return si(id, { aggiornamenti: await quali.elenco({ forza: detto?.forza === true }) });
      if (detto.type === AGGIORNAMENTI_RIAVVIO) return si(id, await quali.serveIlRiavvio());
      if (detto.type === AGGIORNAMENTI_RIAVVIA) {
        this.registro.info("riavvio di Home Assistant chiesto dall'app");
        return si(id, await quali.riavvia());
      }
      if (detto.type === AGGIORNAMENTI_LOGO) return this._ilLogo(detto, chiChiede, amministra);
      if (detto.type === AGGIORNAMENTI_NOTE) {
        const chi = typeof detto.entity_id === "string" ? detto.entity_id : "";
        return si(id, await quali.note(chi));
      }
      const entita = typeof detto.entity_id === "string" ? detto.entity_id.trim() : "";
      this.registro.info(`installazione di ${entita} chiesta dall'app`);
      return si(id, await quali.installa(entita));
    } catch (errore) {
      /* Quello che si puo' spiegare si spiega: «quell'aggiornamento non c'e'
       * piu'» dopo che qualcun altro l'ha gia' fatto e' una frase buona da
       * leggere, e non e' un guasto di niente. */
      if (errore instanceof QuestoNoNo) return no(id, errore.code, errore.message);
      /* E un no di Home Assistant e' suo: il permesso negato di un riavvio si
       * dice com'e', che rifarlo non serve a niente. */
      if (errore?.code) {
        const detto = no(id, errore.code, errore.message || "Home Assistant ha detto no");
        /* La chiave di Home Assistant viaggia fino al telefono: e' quella che
         * dice all'app «e' il Marketplace» (`warning_not_accepted`) in
         * qualunque lingua Home Assistant scriva. */
        if (errore.chiave) detto.error.translation_key = errore.chiave;
        return detto;
      }
      this.registro.errore(`aggiornamenti: ${errore?.message || errore}`);
      return no(id, "ponte_aggiornamenti", "non ha funzionato");
    }
  }

  /* L'avviso del Marketplace, per l'utente con cui GdAHome parla a Home
   * Assistant.
   *
   * Due comandi, e nessuno dei due parte da solo: `ponte/marketplace/avviso`
   * legge (accettato o no, e il testo da leggere), `ponte/marketplace/accetta`
   * accetta — e solo se il messaggio dice `ho_letto: true`, che l'app e la
   * plancia mettono quando una persona preme «Ho letto: accetto anche per
   * GdAHome». Tutti e due stanno in `SOLO_CHI_AMMINISTRA`: chi non amministra
   * qui non arriva. Nel registro resta chi ha accettato, e quando. */
  async _lAvvisoDelMarketplace(detto, chiChiede = "", dalTelefono = false) {
    const id = detto?.id ?? null;
    const avviso = this.marketplace;
    if (!avviso) return no(id, "unknown_command", `non conosco ${detto?.type}`);
    const lingua = typeof detto?.lingua === "string" ? detto.lingua : "it";
    try {
      if (detto.type === AVVISO_STATO) return si(id, await avviso.stato({ lingua }));
      const chi = String(chiChiede || "").trim();
      let nome = "";
      if (chi && this.utenti?.elenco) {
        try {
          nome = (await this.utenti.elenco()).find((uno) => uno.id === chi)?.nome ?? "";
        } catch (_errore) {
          nome = "";
        }
      }
      const fatto = await avviso.accetta({
        hoLetto: detto?.ho_letto === true,
        chi,
        nome,
        da: dalTelefono === true ? "app" : "plancia",
      });
      return si(id, { ...fatto, ...(await avviso.stato({ lingua })) });
    } catch (errore) {
      if (errore instanceof AvvisoNo) return no(id, errore.code, errore.message);
      if (errore?.code) return no(id, errore.code, errore.message || "Home Assistant ha detto no");
      this.registro.errore(`avviso del Marketplace: ${errore?.message || errore}`);
      return no(id, "ponte_marketplace", "non ha funzionato");
    }
  }

  /* Il segno di un aggiornamento, preso e mandato giu'.
   *
   * Due strade, e sono quelle che `ilLogoDi` lascia passare:
   *
   *  - un indirizzo **di casa** (`/api/hassio/addons/<add-on>/icon`): passa da
   *    `_http`, che e' la stessa strada dei file di casa — ha il segno di Home
   *    Assistant, la coda, e il limite su quanto si scarica. Non si riscrive
   *    niente;
   *  - i **marchi** di Home Assistant: un giro fuori, verso un host solo.
   *
   * Non si comprime: un PNG compresso pesa quanto prima, e il gzip qui
   * vorrebbe dire farlo aprire al telefono per niente. E non si tiene da
   * parte: e' il telefono che se lo tiene, e lo chiede una volta per volta che
   * apre la sezione.
   */
  async _ilLogo(detto, chiChiede = "", amministra = null) {
    const id = detto?.id ?? null;
    const entita = typeof detto?.entity_id === "string" ? detto.entity_id : "";
    const dove = await this.aggiornamenti.doveIlLogo(entita);
    if (!dove) return no(id, "not_found", "questo aggiornamento non ha un logo");
    /* L'icona di un add-on si chiede **al Supervisor**, non a Home Assistant.
     *
     * `entity_picture` dice `/api/hassio/addons/<add-on>/icon`, ed e' un
     * indirizzo di Home Assistant: la' quella strada e' un proxy verso il
     * Supervisor, con le **sue** regole di permesso. In una casa vera ha
     * risposto `403` per l'icona di un add-on di un altro (Studio Code
     * Server) mentre dava la nostra: il segno che abbiamo e' quello del
     * Supervisor, non di un utente amministratore di Home Assistant.
     *
     * Al Supervisor la stessa cosa si chiede diretta — `http://supervisor/
     * addons/<add-on>/icon` — e li' non serve nessun permesso: e' la via da
     * cui la pagina di Home Assistant prende le icone di tutti gli add-on, e
     * il Supervisor la serve a chiunque senza guardare il segno. Qui c'era
     * scritto che per farlo serviva `hassio_role: manager`, ed era falso: il
     * segno che parte qui sotto non apre niente in piu'. Una strada in meno
     * in mezzo, e le regole di quella strada non c'entrano piu' niente. */
    const dellAddon = /^\/api\/hassio\/(addons\/[^/]+\/(?:icon|logo))$/.exec(dove);
    if (dellAddon && this.casa?.supervisor && this.casa?.segno) {
      return this._logoDalSupervisor(id, entita, dellAddon[1]);
    }
    if (dove.startsWith("/")) {
      const risposta = await this._http(
        { id, metodo: "GET", percorso: dove, senzaGzip: true },
        chiChiede,
        amministra,
      );
      /* Un 404 da Home Assistant e' una risposta riuscita con dentro un no, e
       * senza questa riga non lo direbbe a nessuno: il telefono vedrebbe
       * «niente logo» e disegnerebbe l'iniziale, e da fuori non si saprebbe
       * mai se l'indirizzo era storto, se il segno non e' passato, o se
       * quell'add-on un'icona non ce l'ha. */
      this._diCosaHaDetto(entita, dove, risposta?.result?.stato);
      return risposta;
    }
    return this._logoDiFuori(id, entita, dove);
  }

  /* L'icona di un add-on, chiesta al Supervisor col suo segno. */
  async _logoDalSupervisor(id, entita, via) {
    const url = `${this.casa.supervisor}/${via}`;
    await this._ilMioTurno();
    try {
      const { stato, tipo, corpo } = await this.scarica({
        url,
        metodo: "GET",
        intestazioni: {
          authorization: `Bearer ${this.casa.segno}`,
          "accept-encoding": "identity",
        },
        insicuro: false,
        massimo: RISPOSTA_MASSIMA,
        attesa: ATTESA,
      });
      this._diCosaHaDetto(entita, url, stato);
      return si(id, impacchetta(stato, tipo, corpo, { senzaGzip: true }));
    } catch (errore) {
      this.registro.attenzione(`il logo di ${entita} (${url}): ${errore?.message || errore}`);
      return no(id, "ponte_http", String(errore?.message || "non ha funzionato"));
    } finally {
      this._finito();
    }
  }

  /* Il logo di un'integrazione: prima Home Assistant, poi il catalogo dei
   * marchi. Chi puo' chiederlo lo ha gia' guardato chi chiama. */
  async _logoDellIntegrazione(detto, { chiChiede, amministra, puoAmministrare }) {
    const id = detto?.id ?? null;
    const dominio = typeof detto.dominio === "string" ? detto.dominio.trim() : "";
    const dove = ilMarchioDi(dominio);
    if (!dove) return no(id, "invalid_format", "quale integrazione?");
    const daCasa = await this._http(
      {
        id,
        metodo: "GET",
        percorso: `/api/brands/integration/${dominio.toLowerCase()}/icon.png`,
        senzaGzip: true,
      },
      chiChiede,
      amministra,
      puoAmministrare,
    );
    if (daCasa?.success && daCasa.result?.stato === 200) return daCasa;
    return this._logoDiFuori(id, `l'integrazione ${dominio}`, dove);
  }

  /* Il segno preso fuori, dai marchi di Home Assistant.
   *
   * Un salto di indirizzo si segue, **uno solo**, e solo verso un indirizzo
   * che passerebbe comunque: senza, un 301 tornava com'era — una risposta
   * riuscita, con dentro niente — e il telefono disegnava l'iniziale senza che
   * nessuno potesse sapere perche'. */
  async _logoDiFuori(id, entita, dove, salti = 1) {
    await this._ilMioTurno();
    /* Il turno si lascia **una volta sola**: dopo un salto lo si lascia prima
     * di chiederne un altro, e il `finally` qui sotto non deve lasciarlo di
     * nuovo — se no il conto scende sotto zero e partono piu' scaricamenti
     * insieme di quanti ne sono permessi. */
    let lasciato = false;
    const rilascia = () => {
      if (lasciato) return;
      lasciato = true;
      this._finito();
    };
    try {
      const { stato, tipo, corpo, intestazioni } = await this.scarica({
        url: dove,
        metodo: "GET",
        intestazioni: { "accept-encoding": "identity" },
        insicuro: false,
        massimo: RISPOSTA_MASSIMA,
        attesa: ATTESA,
      });
      const altrove = stato >= 300 && stato < 400 ? intestazioni?.location : null;
      if (altrove && salti > 0) {
        const laNuova = new URL(altrove, dove).toString();
        if (!laNuova.startsWith(I_MARCHI)) {
          this.registro.attenzione(`il logo di ${entita}: ${dove} manda fuori (${laNuova})`);
          return no(id, "not_found", "quel logo manda da un'altra parte");
        }
        rilascia();
        return this._logoDiFuori(id, entita, laNuova, salti - 1);
      }
      this._diCosaHaDetto(entita, dove, stato);
      return si(id, impacchetta(stato, tipo, corpo, { senzaGzip: true }));
    } catch (errore) {
      this.registro.attenzione(`il logo di ${entita} (${dove}): ${errore?.message || errore}`);
      return no(id, "ponte_http", String(errore?.message || "non ha funzionato"));
    } finally {
      rilascia();
    }
  }

  /* Quando un logo non e' arrivato, si scrive **dove** e **cosa ha detto**. */
  _diCosaHaDetto(entita, dove, stato) {
    if (stato === 200) return;
    this.registro.attenzione(`il logo di ${entita}: ${dove} ha risposto ${stato ?? "niente"}`);
  }

  /* Dove stanno i file della plancia, e quale plancia aprire.
   *
   * Senza `profilo` si risponde con la **prima**, che e' la risposta di
   * sempre: chi ha un'app di ieri non si accorge di niente. Chi lo passa ha
   * scelto una delle altre. E l'elenco viaggia insieme, perche' il selettore
   * lo disegna chi ha appena chiesto la plancia: una seconda domanda per
   * sapere quante sono sarebbe un secondo giro sul filo per niente. */
  _laPlancia(detto, chiChiede = "", amministra = null, soloLaPrima = false) {
    const id = detto?.id ?? null;
    if (!this.plancia?.cE) return no(id, "not_found", "questo ponte non ha la plancia");
    const voluto = typeof detto?.profilo === "string" ? detto.profilo.trim() : "";
    /* gdahome Base: una plancia che non e' la principale all'app non si serve,
     * e glielo si dice col codice del contratto — l'app porta alla pagina
     * Premium invece di aprire in silenzio un'altra plancia. */
    if (soloLaPrima && voluto && voluto !== PROFILO_PRINCIPALE) {
      return no(id, "premium-richiesto", "con GdAHome Base l'app vede la plancia principale");
    }
    const sue = this._lePlanceSue(chiChiede, amministra, soloLaPrima);
    let quale = this.plance ? (voluto ? this.plance.quale(voluto) : this.plance.prima) : null;
    if (voluto && !quale) return no(id, "not_found", "quella plancia non c'e'");
    /* Nessuna plancia per chi chiede: si dice, e non si apre niente.
     *
     * Qui prima c'era un ripiego — «se nessuna e' sua, la prima si apre
     * comunque, se no il telefono si apre sul vuoto» — e quel ripiego
     * **spegneva la restrizione proprio per chi doveva fermare**: bastava
     * farsi un codice per se' per aprire la plancia riservata a un altro,
     * perche' chi non ne ha nessuna ricadeva sulla prima. Una restrizione che
     * si spegne da sola quando uno non ha niente non e' una restrizione.
     *
     * Il vuoto era un problema vero, e la risposta giusta non era aprire
     * un'altra plancia: e' dirlo. L'app scrive che in questa casa non ci sono
     * plance per la sua utenza, e chi legge sa cosa chiedere a chi amministra
     * la casa. */
    if (this.plance && sue.length === 0) {
      return no(id, NIENTE_PER_TE, "in questa casa non ci sono plance per la tua utenza");
    }
    /* Chiedere una plancia che non e' sua non e' un errore da spiegare: e'
     * come chiedere la prima **delle sue**. Dirgli «quella esiste ma non e'
     * tua» sarebbe dirgli una cosa che non deve sapere, e per lui non cambia
     * niente. */
    if (quale && !sue.some((una) => una.profilo === quale.profilo)) {
      quale = sue[0] ?? null;
    }
    /* Chi non ha scelto niente — un telefono appena abbinato, o riabbinato —
     * riceve la prima delle sue. Ma se la prima e' vuota e un'altra delle sue
     * e' configurata, apre quella: «ho riassociato il mio telefono, non vedo
     * piu' nulla» era la principale mai configurata, con la plancia vera
     * accanto. Una scelta detta per nome non si tocca. */
    if (!voluto && quale && this._laTieneConfigurata(quale) === false) {
      const piena = sue.find((una) => this._laTieneConfigurata(una) === true);
      if (piena) quale = piena;
    }
    return si(id, {
      ...this.plancia.descrizione(quale),
      /* Se questa plancia ha una configurazione.
       *
       * Non serve alla plancia — quella se la chiede da se' — serve a **chi la
       * serve**: il servitore dell'app la scrive nella pagina, e la pagina
       * cosi' sa distinguere «la configurazione non e' ancora arrivata» da
       * «non c'e' niente da aspettare». Prima quella differenza la indovinava
       * un orologio di dodici secondi, e dal browser, da fuori, scadeva prima
       * che la pagina fosse in piedi: la plancia diceva «non hai collegato le
       * entita'» a una casa configurata. Vedi
       * `AVVISO_ASPETTA_LA_CONFIGURAZIONE` in `premesse.js`.
       *
       * `null` vuol dire «non lo so», e chi legge tiene l'orologio. */
      configurata: this._laTieneConfigurata(quale),
      plance: sue,
    });
  }

  /* Se il cassetto di questa plancia ha dentro qualcosa. */
  _laTieneConfigurata(quale) {
    const cassetta = this.configurazione;
    if (!cassetta) return null;
    try {
      return eConfigurata(cassetta.leggi(quale?.profilo || PROFILO_PRINCIPALE)?.snapshot?.values);
    } catch (_errore) {
      return null;
    }
  }

  /* Le plance che questo si vede. La regola sta in un posto solo —
   * `laVede` in `plance.js` — ed e' la stessa che vale dentro Home
   * Assistant. */
  /* Se questo telefono vede almeno una plancia.
   *
   * Chi non si sa chi e' — un telefono abbinato prima che i telefoni si
   * intestassero a un utente — passa dalla stessa regola di tutti (`laVede`):
   * vede le plance aperte a tutti, e nessuna di quelle riservate a qualcuno o
   * agli amministratori. «Non si sa» non e' un si'. Una casa senza plance
   * riservate, per lui, resta com'era. */
  _vedeQualchePlancia(chiChiede = "", amministra = null) {
    if (!this.plance) return true;
    return this._lePlanceSue(chiChiede, amministra).length > 0;
  }

  /* Le telecamere che a chi chiede restano chiuse.
   *
   * Sono quelle messe in una plancia che lui non vede, e in **nessuna** di
   * quelle che vede. Una telecamera che non sta in nessuna configurazione —
   * la plancia le trova anche da se' — resta aperta com'era: chiuderla
   * vorrebbe dire spegnere a qualcuno una cosa che non e' riservata a
   * nessuno. Chi vede tutte le plance non ha niente di chiuso; chi non si sa
   * chi e' ha chiuse quelle delle plance riservate, come chiunque non le veda
   * (e le telecamere, senza un utente, non le vede comunque: `_vedeLeTelecamere`).
   *
   * Si rifa' solo quando cambia qualcosa — le plance, le loro
   * configurazioni, chi chiede — perche' lo si chiede a ogni messaggio che
   * apre una telecamera. */
  telecamereChiuse(chiChiede = "", amministra = null) {
    const nessuna = new Set();
    if (!this.plance || !this.configurazione) return nessuna;
    let tutte;
    try {
      tutte = this.plance.elenco();
    } catch (_errore) {
      /* Non si sa quali plance ci sono, e allora non si sa quali telecamere
       * sono riservate: «non lo so» non e' «nessuna», e si chiudono tutte
       * finche' l'elenco non torna leggibile. */
      return TUTTE_CHIUSE;
    }
    const nascoste = tutte.filter((una) => !laVede(una, chiChiede, amministra));
    if (!nascoste.length) return nessuna;
    const viste = tutte.filter((una) => laVede(una, chiChiede, amministra));
    let firma;
    try {
      firma = [
        chiChiede,
        amministra,
        ...tutte.map((una) => `${una.profilo}:${this.configurazione.revisione(una.profilo)}`),
        ...nascoste.map((una) => una.profilo),
      ].join("|");
    } catch (_errore) {
      return TUTTE_CHIUSE;
    }
    if (this._chiuseDi?.firma === firma) return this._chiuseDi.chiuse;
    let illeggibile = false;
    const nominate = (plance, perChiudere) => {
      const trovate = new Set();
      for (const una of plance) {
        let valori;
        try {
          valori = this.configurazione.leggi(una.profilo)?.snapshot?.values;
        } catch (_errore) {
          /* La configurazione di una plancia nascosta che non si legge
           * potrebbe nominare qualunque telecamera: si chiudono tutte. Quella
           * di una plancia vista che non si legge apre solo di meno. */
          if (perChiudere) illeggibile = true;
          continue;
        }
        const testo = valori ? JSON.stringify(valori) : "";
        /* Anche le `image.*`: «Ultimo scatto Cancello» mostra quello che
         * mostra la telecamera. */
        for (const id of testo.match(/\b(?:camera|image)\.[a-z0-9_]+/gi) || [])
          trovate.add(id.toLowerCase());
      }
      return trovate;
    };
    const aperte = nominate(viste, false);
    const daChiudere = nominate(nascoste, true);
    /* Un errore di lettura non si ricorda: al prossimo messaggio si riprova. */
    if (illeggibile) return TUTTE_CHIUSE;
    const chiuse = new Set([...daChiudere].filter((una) => !aperte.has(una)));
    this._chiuseDi = { firma, chiuse };
    return chiuse;
  }

  /* Se il profilo e' quello di una plancia che chi chiede non vede. Un
   * profilo che non e' di nessuna plancia — la cassetta ne ha anche per chi
   * non ha ancora fatto la sua — resta com'era: non c'e' niente da riservare.
   * Chi non si sa chi e' passa dalla stessa regola: le riservate gli restano
   * nascoste. */
  _profiloNascosto(profilo, chiChiede = "", amministra = null) {
    if (!this.plance) return false;
    const quale = this.plance.quale?.(String(profilo || PROFILO_PRINCIPALE));
    if (!quale) return false;
    return !laVede(quale, chiChiede, amministra);
  }

  /* L'origine del pannello a muro, per chi vede il pannello ma non la
   * plancia da cui legge («il 4 pollici e' collegato come rustico»).
   *
   * Le regole, tutte, uguali per le due domande (`MURO_FONTE`, `MURO_CODICE`):
   *
   *  - solo chi e' entrato: senza un utente si risponde di no;
   *  - con GdAHome Base dall'app, solo la principale (il pannello e' Premium);
   *  - il pannello dev'essere una plancia che c'e', che chi chiede vede, e
   *    che e' davvero a muro; la sua origine dev'essere un'altra plancia che
   *    c'e'. Altrimenti «non c'e'», come per una plancia riservata;
   *  - esce `fonteDaiValori` — stanze, luci, clima, tapparelle, telecamere,
   *    azioni, persone, antifurto, energia: quello che il pannello disegna —
   *    e mai la configurazione della plancia di origine; e nessun codice: i
   *    tasti dell'antifurto che ne chiedono uno arrivano col segno
   *    `codiceAlPonte` (`fonteSenzaCodici`), e il codice scritto lo controlla
   *    `_ilCodiceDelMuro`, che risponde si' o no e basta.
   *
   * Niente si scrive: sono domande e basta. */
  async _laOrigineDelMuro(detto, chiChiede = "", amministra = null, soloLaPrima = false) {
    const id = detto?.id ?? null;
    if (!String(chiChiede || "").trim())
      return { no: no(id, "unauthorized", "il pannello a muro lo legge chi e' entrato") };
    const cassetta = this.configurazione;
    if (!cassetta) return { no: no(id, "unknown_command", `non conosco ${detto?.type}`) };
    const profilo = String(detto?.profile ?? "");
    if (!Configurazione.profiloBuono(profilo))
      return { no: no(id, "invalid_format", "profilo non valido") };
    if (soloLaPrima && profilo !== PROFILO_PRINCIPALE)
      return {
        no: no(id, "premium-richiesto", "con GdAHome Base l'app vede la plancia principale"),
      };
    const nonCe = { no: no(id, "not_found", "quella plancia non c'e'") };
    if (this.plance && !this.plance.quale?.(profilo)) return nonCe;
    if (this._profiloNascosto(profilo, chiChiede, amministra)) return nonCe;
    await this._laPrendeDallIntegrazione(profilo);
    const muro = muroPulito(cassetta.leggi(profilo)?.snapshot?.values?.[CHIAVE_MURO]);
    /* `origine`: quella che il Config del muro sta scegliendo, prima di
     * salvarla. «Selezionando la plancia principale con tutti i dati dentro si
     * concatena qualcosa»: il Config la leggeva scaricando tutta la sua
     * configurazione, foto comprese — megabyte, che in otto secondi non
     * arrivavano — e il muro restava coi dati della plancia stessa. Qui esce
     * solo quello che il muro mostra. Un'origine diversa da quella salvata si
     * da' solo a chi la vede: e' la stessa cosa che leggerebbe da se'. */
    const chiesta = String(detto?.origine ?? "");
    if (chiesta) {
      if (!Configurazione.profiloBuono(chiesta) || chiesta === profilo) return nonCe;
      if (soloLaPrima && chiesta !== PROFILO_PRINCIPALE)
        return {
          no: no(id, "premium-richiesto", "con GdAHome Base l'app vede la plancia principale"),
        };
      if (chiesta !== muro.fonte && this._profiloNascosto(chiesta, chiChiede, amministra))
        return nonCe;
    }
    const origine = chiesta || muro.fonte;
    if ((!chiesta && !muro.attiva) || !origine || origine === profilo) return nonCe;
    if (!Configurazione.profiloBuono(origine)) return nonCe;
    if (this.plance && !this.plance.quale?.(origine)) return nonCe;
    await this._laPrendeDallIntegrazione(origine);
    return { valori: cassetta.leggi(origine)?.snapshot?.values || {} };
  }

  async _laFonteDelMuro(detto, chiChiede = "", amministra = null, soloLaPrima = false) {
    const id = detto?.id ?? null;
    try {
      const letta = await this._laOrigineDelMuro(detto, chiChiede, amministra, soloLaPrima);
      if (letta.no) return letta.no;
      return si(id, { fonte: fonteSenzaCodici(fonteDaiValori(letta.valori)) });
    } catch (errore) {
      this.registro.errore(`origine del pannello a muro: ${errore?.message || errore}`);
      return no(id, "ponte_config", "non ha funzionato");
    }
  }

  /* Il codice di un tasto dell'antifurto su misura, scritto su un pannello a
   * muro che quel codice non l'ha avuto (`codiceAlPonte`). Si confronta con
   * quello della plancia di origine e si risponde `giusto: true/false`: il
   * codice non esce mai. Cinque sbagliati in un minuto per chi scrive, e per
   * quel minuto si risponde di no senza nemmeno guardare: un tastierino non
   * si prova a forza di tentativi. */
  async _ilCodiceDelMuro(detto, chiChiede = "", amministra = null, soloLaPrima = false) {
    const id = detto?.id ?? null;
    const chi = String(chiChiede || "").trim();
    const adesso = Date.now();
    this._codiciSbagliati ??= new Map();
    const sbagliati = (this._codiciSbagliati.get(chi) || []).filter((t) => adesso - t < 60000);
    if (chi && sbagliati.length >= CODICI_SBAGLIATI_AL_MINUTO)
      return no(id, "rate_limited", "troppi codici sbagliati: riprova fra un minuto");
    /* Il tentativo si conta subito, prima di aspettare la configurazione:
     * contato dopo l'`await`, mille richieste partite insieme leggevano tutte
     * lo stesso conto a zero e passavano tutte. Se poi il codice e' giusto, o
     * non si e' nemmeno confrontato, il tentativo si toglie. */
    sbagliati.push(adesso);
    this._codiciSbagliati.set(chi, sbagliati);
    const nonContato = () => {
      const dove = sbagliati.indexOf(adesso);
      if (dove >= 0) sbagliati.splice(dove, 1);
    };
    try {
      const letta = await this._laOrigineDelMuro(detto, chiChiede, amministra, soloLaPrima);
      if (letta.no) {
        nonContato();
        return letta.no;
      }
      const modo = normalizzaModiSuMisura(
        (() => {
          try {
            const grezzo = letta.valori[CHIAVE_ANTIFURTO_SU_MISURA];
            return typeof grezzo === "string" ? JSON.parse(grezzo) : grezzo;
          } catch (_errore) {
            return [];
          }
        })(),
      ).find((uno) => uno.id === String(detto?.modo ?? ""));
      if (!modo) {
        nonContato();
        return no(id, "not_found", "quel tasto non c'e'");
      }
      const giusto = ilCodiceApreIlModo(modo, String(detto?.codice ?? ""));
      if (giusto) this._codiciSbagliati.delete(chi);
      return si(id, { giusto });
    } catch (errore) {
      nonContato();
      this.registro.errore(`codice del pannello a muro: ${errore?.message || errore}`);
      return no(id, "ponte_config", "non ha funzionato");
    }
  }

  async _laMusica(detto, chiChiede = "", amministra = null, soloLaPrima = false) {
    const id = detto?.id ?? null;
    const musica = this.musica;
    const cassetta = this.configurazione;
    if (!musica?.riconosce?.(detto?.type) || !cassetta)
      return no(id, "unknown_command", `non conosco ${detto?.type}`);
    let profilo = PROFILO_PRINCIPALE;
    if (this.plance) {
      const sue = this._lePlanceSue(chiChiede, amministra, soloLaPrima);
      const voluto = String(detto?.profile ?? "");
      const quale =
        sue.find((una) => voluto && una.profilo === voluto) ??
        sue.find((una) => una.profilo === PROFILO_PRINCIPALE) ??
        sue[0];
      if (!quale) return no(id, "not_found", "nessuna plancia da cui prendere la musica");
      profilo = quale.profilo;
    }
    try {
      await this._laPrendeDallIntegrazione(profilo);
    } catch (_errore) {
      /* Si va avanti con quello che c'e'. */
    }
    const valori = cassetta.leggi(profilo)?.snapshot?.values || {};
    return musica.rispondi(detto, { valori, profilo });
  }

  _lePlanceSue(chiChiede = "", amministra = null, soloLaPrima = false) {
    const elenco = this.plance ? this.plance.elenco() : [];
    /* Con gdahome Base l'elenco che va all'app ha dentro la principale e
     * basta: le altre restano sul disco, intatte, e tornano il giorno che la
     * casa e' Premium. */
    const tutte = soloLaPrima ? elenco.filter((una) => una.profilo === PROFILO_PRINCIPALE) : elenco;
    /* Anche senza identita': `laVede` lascia le plance aperte a tutti e
     * chiude le riservate. */
    return tutte.filter((una) => laVede(una, chiChiede, amministra));
  }

  /* Aggiungere, rinominare e togliere una plancia.
   *
   * Togliendone una va via anche il suo cassetto nella configurazione: se
   * restasse, chi rifacesse una plancia con lo stesso nome si ritroverebbe
   * dentro il lavoro di quella di prima. Quel cassetto lo tiene la cassetta
   * della configurazione, e a lei si chiede. */
  _lePlance(detto, chiChiede = "", amministra = null, soloLaPrima = false) {
    const id = detto?.id ?? null;
    const plance = this.plance;
    if (!plance) return no(id, "unknown_command", `non conosco ${detto.type}`);
    /* Le sue, e solo le sue. Anche quando sono zero: un elenco che si
     * riempie di quelle degli altri appena il tuo e' vuoto e' lo stesso buco
     * di `_laPlancia`, un piano piu' sotto. */
    const sue = () => this._lePlanceSue(chiChiede, amministra, soloLaPrima);
    /* E quello che non si vede non si tocca: senza questo, chi non vede una
     * plancia poteva comunque rinominarla o toglierla passandone il profilo,
     * che e' peggio che vederla. */
    const nonESua = (quello) => {
      if (!quello) return false;
      const mie = this._lePlanceSue(chiChiede, amministra, soloLaPrima);
      return !mie.some((una) => una.profilo === quello);
    };
    const titolo = typeof detto.titolo === "string" ? detto.titolo : "";
    const profilo = typeof detto.profilo === "string" ? detto.profilo : "";
    try {
      switch (PLANCE.get(detto.type)) {
        case "elenco":
          return si(id, { plance: sue() });
        case "aggiungi": {
          const nuova = aggiungiUnaPlancia(
            { plance, configurazione: this.configurazione, registro: this.registro },
            {
              titolo,
              modello: detto.modello,
              partenza: detto.partenza,
              utenti: Array.isArray(detto.utenti) ? detto.utenti : null,
            },
          );
          return si(id, { plance: sue(), quale: nuova });
        }
        case "rinomina":
          if (nonESua(profilo)) return no(id, NIENTE_PER_TE, "quella plancia non e' tua");
          return si(id, {
            quale: plance.rinomina(profilo, titolo),
            plance: sue(),
          });
        case "togli":
          if (nonESua(profilo)) return no(id, NIENTE_PER_TE, "quella plancia non e' tua");
          plance.togli(profilo, {
            dimentica: (quello) => this.configurazione?.dimentica(quello),
          });
          return si(id, { plance: sue() });
        default:
          return no(id, "unknown_command", `non conosco ${detto.type}`);
      }
    } catch (errore) {
      if (
        errore instanceof TroppePlance ||
        errore instanceof QuellaPlanciaNo ||
        errore instanceof PremiumRichiesto
      ) {
        return no(id, errore.codice, errore.message);
      }
      this.registro.errore(`le plance sono andate storte: ${errore?.message || errore}`);
      return no(id, "ponte_plance", "non ha funzionato");
    }
  }

  /* Se questa casa sta nei limiti di gdahome Base. Senza licenze, no. */
  _limitata() {
    try {
      return this.licenze?.limitata === true || this.licenze?.soloLaPrincipaleNellApp === true;
    } catch (_errore) {
      return false;
    }
  }

  /* Le licenze: com'e' messa la casa, una ricevuta, un codice regalo.
   *
   * La risposta e' sempre lo stato intero, anche dopo una ricevuta o un
   * codice: l'app ridisegna la pagina Premium da quello, e non deve fare una
   * seconda domanda per sapere cosa e' cambiato.
   *
   * A un telefono entrato col codice della casa di prova lo stato dice anche
   * `telefonoDiProva: true`. Chi rivede l'app per i negozi entra con quel
   * codice, e i negozi vogliono due cose diverse: Google la casa Premium,
   * perche' li' non si compra; Apple gli abbonamenti in vista, da provare.
   * Con questa riga la casa resta Premium per tutti e due, e l'app, solo su
   * quei telefoni, lascia in vista gli abbonamenti. Agli altri telefoni non
   * si dice niente: la loro pagina Premium resta quella di sempre. */
  /* Lo stato delle licenze chiesto al quadro adesso, non quello del giro
   * delle sei ore.
   *
   * L'app lo chiede a ogni collegamento. Prima rispondeva quello che la casa
   * sapeva gia': un Premium ridato — un regalo rifatto, un abbonamento
   * ripreso — la casa lo vedeva fino a sei ore dopo, e il telefono restava
   * fuori. Adesso a ogni collegamento la casa richiede al quadro; una domanda
   * di pochi secondi fa vale ancora (`ANCORA_FRESCA` in `licenze.js`), e il
   * quadro ha il suo freno. Se il quadro tarda si risponde con quello che si
   * sa: l'app non resta ad aspettare. */
  async _laLicenzaFresca(licenze) {
    if (typeof licenze.ricontrolla !== "function") return licenze.stato();
    let tardi;
    const attesa = new Promise((ok) => {
      tardi = setTimeout(() => ok(licenze.stato()), ATTESA_DELLA_LICENZA);
    });
    try {
      return await Promise.race([licenze.ricontrolla(), attesa]);
    } finally {
      clearTimeout(tardi);
    }
  }

  async _laLicenza(detto, { diProva = false } = {}) {
    const id = detto?.id ?? null;
    const licenze = this.licenze;
    const cosa = LICENZA.get(detto?.type);
    const aChiChiede = (stato) => (diProva === true ? { ...stato, telefonoDiProva: true } : stato);
    if (cosa === "stato") {
      if (!licenze) {
        const spenta = { attiva: false, scade: null, pagato: null, origine: null, fino: null };
        return si(id, {
          attive: false,
          gdahome: spenta,
          gdanav: spenta,
          gettoni: {},
          licenze: [],
          ultima: null,
        });
      }
      return si(id, aChiChiede(await this._laLicenzaFresca(licenze)));
    }
    if (!licenze) return no(id, "licenze-spente", "questo ponte non ha le licenze");
    try {
      if (cosa === "negozio") {
        return si(
          id,
          aChiChiede(
            await licenze.negozio({
              app: detto.app,
              piattaforma: detto.piattaforma,
              prodotto: detto.prodotto,
              ricevuta: detto.ricevuta,
            }),
          ),
        );
      }
      return si(id, aChiChiede(await licenze.riscatta(detto.codice)));
    } catch (errore) {
      if (errore instanceof LicenzaNo) return no(id, errore.codice, errore.message);
      this.registro.errore(`la licenza e' andata storta: ${errore?.message || errore}`);
      return no(id, "ponte_licenza", "non ha funzionato");
    }
  }

  /* «Se aggiorno un'entita' nella plancia, nella plancia wall non si
   * aggiorna. Gli aggiornamenti devono essere in tempo reale.» Una
   * configurazione salvata davvero si dice sul bus di Home Assistant
   * (`dashboardmodern_config`, col profilo): il pannello a muro che legge da
   * quella plancia la rilegge subito. Lo dice e non aspetta: il salvataggio
   * non dipende dall'avviso, e un avviso perso costa solo il giro successivo. */
  _eCambiata(esito) {
    if (esito?.status === STATO.salvato && typeof this.casa?.chiedi === "function") {
      this.casa
        .chiedi({
          type: "fire_event",
          event_type: EVENTO_CONFIGURAZIONE,
          event_data: { profile: esito.profile },
        })
        .catch(() => {});
    }
    return esito;
  }

  _revisioni(detto, soloLaPrima = false, chiChiede = "", amministra = null) {
    const id = detto?.id ?? null;
    const cassetta = this.configurazione;
    if (!cassetta) return no(id, "unknown_command", `non conosco ${detto?.type}`);
    const chiesti = Array.isArray(detto?.profili) ? detto.profili : [PROFILO_PRINCIPALE];
    const revisioni = {};
    for (const profilo of chiesti.slice(0, REVISIONI_AL_MASSIMO)) {
      if (!Configurazione.profiloBuono(profilo)) continue;
      /* Con Base l'app vede la principale e basta: delle altre non si dice
       * nemmeno il numero. */
      if (soloLaPrima && profilo !== PROFILO_PRINCIPALE) continue;
      /* Di una plancia che non vede, nemmeno il numero. */
      if (this._profiloNascosto(profilo, chiChiede, amministra)) continue;
      revisioni[profilo] = cassetta.revisione(profilo);
    }
    return si(id, { revisioni });
  }

  /* Se chi chiede puo' mettere mano alla Config di questa plancia: la regola
   * sta in `chi-configura.js`, qui si va a prendere quello che le serve.
   *
   * Gli amministratori si leggono dallo scatto **gia' salvato**, non da quello
   * che arriva: chi non e' l'amministratore non si toglie la restrizione
   * scrivendola vuota nel salvataggio che manda. L'elenco degli utenti si
   * chiede solo quando la casella e' piena — una plancia senza restrizione non
   * deve pagare una domanda a Home Assistant per ogni salvataggio — e se Home
   * Assistant non lo sa dire la risposta e' no. */
  async _puoConfigurare(profilo, chiChiede = "", puoAmministrare = false) {
    const amministratori = this._amministratoriDi(profilo);
    if (!amministratori.length) return true;
    let utenti = null;
    if (chiChiede && this.utenti?.elenco) {
      try {
        utenti = await this.utenti.elenco();
      } catch (_errore) {
        utenti = null;
      }
    }
    return puoConfigurare({ amministratori, chiChiede, utenti, puoAmministrare });
  }

  _amministratoriDi(profilo) {
    if (!this.configurazione || !Configurazione.profiloBuono(profilo)) return [];
    try {
      return amministratoriDellaPlancia(this.configurazione.leggi(profilo)?.snapshot?.values);
    } catch (_errore) {
      return [];
    }
  }

  /* La risposta ad `auth/current_user`: chi c'e' dall'altra parte del filo,
   * nella forma di Home Assistant, e se a lui la Config si apre.
   *
   * Chi non si sa chi sia — un telefono abbinato prima che i telefoni si
   * intestassero a qualcuno — riceve un utente senza nome: e' la verita', e la
   * pagina con un utente senza nome sa cosa fare. Il profilo e' quello della
   * plancia che chiede, perche' ogni plancia ha la sua casella. */
  async _chiSono(detto, chiChiede = "", puoAmministrare = false, ospite = null) {
    const id = detto?.id ?? null;
    const chi = String(chiChiede || "").trim();
    let lui = null;
    if (chi && this.utenti?.elenco) {
      try {
        lui = (await this.utenti.elenco()).find((uno) => uno.id === chi) ?? null;
      } catch (_errore) {
        lui = null;
      }
    }
    const profilo = Configurazione.profiloBuono(detto?.profile)
      ? detto.profile
      : PROFILO_PRINCIPALE;
    return si(id, {
      id: chi,
      name: lui?.nome ?? "",
      is_admin: puoAmministrare === true,
      /* Tutte e due le porte, come la voce «Configurazione» del menu
       * dell'app (`ponte/plance/mia`): salvare e' di chi amministra la casa
       * (`SOLO_CHI_AMMINISTRA`), e dentro la plancia di chi la casella nomina.
       * Prima qui si guardava solo la casella, e vuota voleva dire «si'» per
       * chiunque: a chi non amministra restavano in vista l'ingranaggio, la
       * linguetta e la chiave inglese del «colpo d'occhio», su una Config
       * che poi non gli si salvava. */
      gdahome_config:
        !ospite &&
        puoAmministrare === true &&
        (await this._puoConfigurare(profilo, chi, puoAmministrare)),
      /* Un ospite: l'app gli dice fino a quando (`ospiti.js`). */
      ...(ospite
        ? {
            gdahome_ospite: {
              nome: String(ospite.nome || ""),
              ...(Number.isFinite(ospite.finoA) ? { finoA: ospite.finoA } : {}),
              permessi: ospite.permessi || {},
            },
          }
        : {}),
    });
  }

  async _configurazione(detto, chiChiede = "", amministra = null, soloLaPrima = false) {
    const id = detto.id ?? null;
    const cassetta = this.configurazione;
    if (!cassetta) return no(id, "unknown_command", `non conosco ${detto.type}`);
    const profilo = detto.profile ?? PROFILO_PRINCIPALE;
    if (!Configurazione.profiloBuono(profilo))
      return no(id, "invalid_format", "profilo non valido");
    try {
      if (detto.type === CONFIG_GET) {
        /* Leggere si', ma la plancia di un profilo che c'e'. Un profilo
         * inventato rispondeva con lo scatto vuoto e, dentro, i nomi di tutte
         * le plance della casa (`profiles`) — anche di quelle riservate ad
         * altri — e ogni nome nuovo restava per sempre fra quelli gia'
         * chiesti all'integrazione (`_giaChiesti`). E dei nomi si dicono solo
         * quelli delle plance che chi chiede vede. */
        if (this.plance) {
          if (!this.plance.quale(profilo)) return no(id, "not_found", "quella plancia non c'e'");
          await this._laPrendeDallIntegrazione(profilo);
          const sue = new Set(
            this._lePlanceSue(chiChiede, amministra, soloLaPrima).map((una) => una.profilo),
          );
          const letta = cassetta.leggi(profilo);
          const profiles = (letta?.profiles || []).filter((uno) => sue.has(uno));
          /* «Uguale a quella che hai.» La pagina dice la revisione che ha gia'
           * (`se_diversa_da`, in `config-persistence-section.js`): se e'
           * ancora quella, i valori — alcuni megabyte con le foto — non si
           * rimandano. Rileggeva tutto a ogni ritorno in primo piano. */
          const giaSua = Number(detto.se_diversa_da);
          const scatto = letta?.snapshot;
          if (
            scatto &&
            Number.isInteger(giaSua) &&
            giaSua > 0 &&
            giaSua === Number(scatto.revision)
          ) {
            const { values: _valori, ...senzaValori } = scatto;
            return si(id, {
              profile: letta.profile,
              requested_profile: letta.requested_profile ?? null,
              unchanged: true,
              snapshot: senzaValori,
              recoverable: [],
              profiles,
            });
          }
          return si(id, { ...letta, profiles });
        }
        await this._laPrendeDallIntegrazione(profilo);
        return si(id, cassetta.leggi(profilo));
      }
      /* Scrivere si', ma solo nel cassetto di una plancia che c'e', e solo
       * da una pagina di questa sua vita.
       *
       * Senza queste due righe una plancia tolta poteva tornare: una pagina
       * rimasta aperta da qualche parte, al suo giro, trova il cassetto vuoto
       * — `togli` l'ha appena svuotato — e ci rispinge la copia che ha in
       * mano. Prima che la plancia venga rifatta, quel cassetto non e' di
       * nessuno e nessuno lo vede; il giorno che qualcuno rifa' una plancia
       * con lo stesso titolo, se la ritrova piena della roba di quella morta.
       * Dopo, la pagina vecchia scriverebbe direttamente in quella nuova.
       * Leggere invece resta libero: un cassetto vuoto letto non fa danni.
       * Dove le plance non ci sono — un ponte di prova, una cassetta usata da
       * sola — non si guarda niente, come prima. */
      if (this.plance) {
        const quale = this.plance.quale(profilo);
        if (!quale) return no(id, "not_found", "quella plancia non c'e'");
        if (!eDiQuestaVita(quale, detto.entry_id)) {
          this.registro.info(
            `una pagina della plancia «${quale.titolo}» di prima voleva scriverci dentro: non scrive`,
          );
          return no(id, "plancia_rinata", "questa pagina e' di una plancia che non c'e' piu'");
        }
      }
      if (detto.type === CONFIG_RESTORE) {
        const revisione = Number(detto.revision);
        if (!Number.isFinite(revisione)) return no(id, "invalid_format", "manca la revisione");
        /* Senza un utente non si cambiano le automazioni, nemmeno tornando a
         * una revisione di prima: vedi `conservaLeAutomazioni`. */
        if (!String(chiChiede || "").trim()) {
          const voluta = cassetta.valoriDellaRevisione?.(profilo, revisione);
          const adesso = cassetta.leggi(profilo)?.snapshot?.values || {};
          if (
            voluta &&
            (voluta[CHIAVE_AUTOMAZIONI] ?? null) !== (adesso[CHIAVE_AUTOMAZIONI] ?? null)
          )
            return no(id, "unauthorized", "le automazioni le cambia solo chi ha un utente");
        }
        return si(id, this._eCambiata(cassetta.ripristina(profilo, revisione)));
      }
      const scatto = detto.snapshot;
      if (
        !scatto ||
        typeof scatto !== "object" ||
        !scatto.values ||
        typeof scatto.values !== "object"
      )
        return no(id, "invalid_format", "manca lo scatto");
      return si(
        id,
        this._eCambiata(
          /* Un `cd_branding` senza la casella non la svuota: vedi
           * `conservaGliAmministratori`. */
          cassetta.scrivi(
            profilo,
            conservaLeAutomazioni(
              conservaGliAmministratori(scatto.values, cassetta.leggi(profilo)?.snapshot?.values),
              cassetta.leggi(profilo)?.snapshot?.values,
              chiChiede,
            ),
            {
              keys_revision: scatto.keys_revision ?? 0,
              writer_generation: scatto.writer_generation ?? 0,
              updated_at: scatto.updated_at ?? 0,
              expected_revision: detto.expected_revision ?? null,
              reset: detto.reset === true,
            },
          ),
        ),
      );
    } catch (errore) {
      if (errore instanceof ScattoTroppoGrande) return no(id, "snapshot_too_large", errore.message);
      this.registro.errore(`configurazione andata storta: ${errore?.message || errore}`);
      return no(id, "ponte_config", "non ha funzionato");
    }
  }

  /* Chi aveva la dashboard prima di gdahome non ricomincia da zero.
   *
   * L'integrazione di DashboardModern — quella che si installa da HACS — la
   * configurazione la tiene in Home Assistant, in `.storage`, e risponde lei
   * a `dashboardmodern/config/*`. Il ponte risponde a quegli **stessi**
   * comandi con la propria cassetta, che per una casa nuova e' vuota: e cosi'
   * chi la plancia l'aveva gia' configurata in Home Assistant apriva l'app e
   * la trovava bianca, e doveva rifare tutto — importare le entita', rimettere
   * le sezioni. L'ha segnalato un provatore, e non e' un caso raro: e' quello
   * che succede a chiunque installi gdahome su una casa che la dashboard ce
   * l'ha gia'.
   *
   * Allora la prima volta che si chiede la configurazione di un profilo, e
   * qui non c'e' niente, la si chiede a Home Assistant: se l'integrazione c'e'
   * risponde lei, e quello che risponde si adotta. La forma e' la stessa —
   * `config_store.py` e `configurazione.js` sono gemelli, e lo scatto
   * pubblico ha gli stessi sei campi — quindi non c'e' niente da tradurre.
   *
   * Tre regole, e sono quelle che rendono questa cosa sicura:
   *
   *  - si guarda **solo** quando qui e' vuoto. Una configurazione fatta
   *    dall'app non viene mai coperta da quella vecchia dell'integrazione;
   *  - si chiede **una volta per profilo**, e se Home Assistant risponde che
   *    quel comando non lo conosce — cioe' l'integrazione non c'e', ed e' il
   *    caso della maggior parte delle case — non si chiede piu' per nessuno;
   *  - non solleva mai. Una casa senza integrazione, un filo caduto, una
   *    risposta strana: si va avanti con la cassetta vuota, che e' esattamente
   *    quello che si faceva prima.
   */
  async _laPrendeDallIntegrazione(profilo) {
    const cassetta = this.configurazione;
    if (!cassetta || !this.casa || this._nienteIntegrazione) return;
    this._giaChiesti ??= new Set();
    if (this._giaChiesti.has(profilo)) return;
    this._giaChiesti.add(profilo);

    /* Se qui c'e' gia' qualcosa, la buona e' questa. */
    try {
      if (eConfigurata(cassetta.leggi(profilo)?.snapshot?.values)) return;
    } catch (_errore) {
      return;
    }

    let suo;
    try {
      /* Quattro secondi e non venti.
       *
       * Di questa domanda sta aspettando la **prima lettura della plancia**:
       * la pagina ha appena aperto il filo e non disegna niente finche' non
       * sa com'e' configurata. Una casa che non risponde non deve tenere una
       * plancia bianca per venti secondi — dopo quattro si va avanti con
       * quello che c'e', che prima di oggi era tutto quello che si faceva. */
      suo = await this.casa.chiedi({ type: CONFIG_GET, profile: profilo }, { entro: 4000 });
    } catch (errore) {
      if (errore?.code === "unknown_command") {
        /* In questa casa l'integrazione non c'e', e non ci sara' nemmeno fra
         * un minuto: non si chiede piu' per nessun profilo. */
        this._nienteIntegrazione = true;
        return;
      }
      /* Il filo caduto, o una casa lenta: non e' una risposta, e non si tiene
       * per una risposta. La prossima volta che si apre la plancia si
       * richiede — una casa che non risponde ha problemi piu' grossi di
       * questo, e non e' un motivo per perdersi la configurazione di chi
       * aveva l'integrazione. */
      this._giaChiesti.delete(profilo);
      this.registro.info(
        `la configurazione dell'integrazione non si e' letta: ${errore?.message || errore}`,
      );
      return;
    }

    const scatto = suo?.snapshot;
    if (!scatto || !eConfigurata(scatto.values)) return;

    try {
      const esito = cassetta.scrivi(profilo, scatto.values, {
        keys_revision: scatto.keys_revision ?? 0,
        writer_generation: scatto.writer_generation ?? 0,
        updated_at: scatto.updated_at ?? 0,
      });
      this.registro.info(
        `la plancia «${profilo}» prende la configurazione dall'integrazione di Home Assistant (${esito?.status || "?"})`,
      );
    } catch (errore) {
      this.registro.attenzione(
        `la configurazione dell'integrazione non si e' adottata: ${errore?.message || errore}`,
      );
    }
  }

  /* La chat di assistenza della plancia, quella che non passa da GitHub.
   *
   * Le quattro risposte hanno la forma che la finestra dell'assistenza si
   * aspetta — sono quelle di `websocket_api.py` dell'integrazione, una per
   * una — perche' la finestra e' la sua e non si tocca. */
  async _chat(detto) {
    const id = detto.id ?? null;
    const chat = this.chat;
    if (!chat) return no(id, "unknown_command", `non conosco ${detto.type}`);
    try {
      switch (detto.type) {
        case CHAT_STATO:
          return si(id, chat.stato());
        case CHAT_FILO:
          return si(id, await chat.conversazione());
        case CHAT_MANDA:
          return si(
            id,
            await chat.scrivi(typeof detto.message === "string" ? detto.message : "", {
              nome: typeof detto.name === "string" ? detto.name : "",
              lingua: typeof detto.locale === "string" ? detto.locale : "",
            }),
          );
        case CHAT_DIMENTICA:
          return si(id, { forgotten: await chat.dimentica() });
        default:
          return no(id, "unknown_command", `non conosco ${detto.type}`);
      }
    } catch (errore) {
      if (errore instanceof ChatHaDettoNo) return no(id, errore.codice, errore.message);
      this.registro.errore(`la chat e' andata storta: ${errore?.message || errore}`);
      return no(id, "ponte_chat", "non ha funzionato");
    }
  }

  /* L'altra meta': la coda di tutte le case, per chi risponde.
   *
   * Le risposte hanno i nomi di `websocket_api.py` — `conversations`,
   * `messages`, `message`, `dropped` — perche' a leggerle c'e' il Cruscotto
   * della plancia, che e' scritto per quelli.
   *
   * **Chi puo' chiedere.** Chiunque sia gia' entrato: un telefono abbinato o
   * una finestra della plancia dentro Home Assistant. Nel ponte non c'e'
   * nessun grado di amministratore da controllare — chi e' passato
   * dall'abbinamento e' gia' dentro casa — e il confine vero e' un altro: la
   * chiave della console. Sta nelle opzioni dell'add-on, che si aprono solo da
   * Home Assistant e solo da chi lo amministra, e senza quella qui non si
   * apre niente in nessuna casa del mondo. */
  async _laConsoleDellaChat(detto) {
    const id = detto.id ?? null;
    const chat = this.chat;
    if (!chat) return no(id, "unknown_command", `non conosco ${detto.type}`);
    /* Una linea la si nomina in due modi, perche' due finestre la nominano in
     * due modi: `line` e' come la chiama la plancia, `linea` come la chiama
     * l'app. Il primo che c'e' vale. */
    const linea =
      typeof detto.line === "string"
        ? detto.line
        : typeof detto.linea === "string"
          ? detto.linea
          : "";
    const testo =
      typeof detto.message === "string"
        ? detto.message
        : typeof detto.testo === "string"
          ? detto.testo
          : "";
    try {
      switch (DI_CHI_RISPONDE.get(detto.type)) {
        case "coda":
          return si(id, { conversations: await chat.coda() });
        case "apri":
          return si(id, { messages: await chat.apri(linea) });
        case "rispondi":
          return si(id, { message: await chat.replica(linea, testo) });
        case "butta":
          return si(id, { dropped: await chat.butta(linea) });
        default:
          return no(id, "unknown_command", `non conosco ${detto.type}`);
      }
    } catch (errore) {
      if (errore instanceof ChatHaDettoNo) return no(id, errore.codice, errore.message);
      this.registro.errore(`la console della chat e' andata storta: ${errore?.message || errore}`);
      return no(id, "ponte_chat", "non ha funzionato");
    }
  }

  /**
   * Un dispositivo Zigbee nuovo, dal telefono.
   *
   * Quattro domande e nient'altro: com'e' messa la rete, aprila, richiudila,
   * e dagli un nome. Quello che entra lo sente il ponte da solo (vedi
   * `zigbee.js`), e chi guarda lo scopre richiedendo lo stato — non c'e' un
   * annuncio che arriva al telefono, perche' il telefono la schermata ce
   * l'ha aperta davanti e la puo' chiedere lui.
   *
   * Il passo «dove lo metto» non e' qui e non e' dell'app: lo fa la plancia,
   * che le sue sezioni le conosce. Scriverlo da questa parte vorrebbe dire
   * scrivere due volte le tre forme diverse che hanno le prese, le luci e i
   * varchi.
   */
  async _zigbee(detto) {
    const id = detto.id ?? null;
    const zigbee = this.zigbee;
    if (!zigbee) return no(id, "unknown_command", `non conosco ${detto.type}`);
    try {
      switch (detto.type) {
        case "ponte/zigbee/stato":
          return si(id, await zigbee.stato());
        case "ponte/zigbee/apri":
          return si(id, await zigbee.apri({ secondi: detto.secondi }));
        case "ponte/zigbee/chiudi":
          return si(id, await zigbee.chiudi());
        /* La mappa: le righe le prende la rete, il disegno lo fa chi disegna,
         * e qui i due si mettono insieme. `scuro` perche' l'app ha due vesti e
         * una mappa nera su nero non si vede: chi la chiede sa in quale sta. */
        case "ponte/zigbee/mappa": {
          const detta = await zigbee.mappa({ rifai: detto.rifai === true });
          if (!detta.righe.length)
            return si(id, { ...detta, fili: [], rami: [], soli: [], svg: "" });
          const fili = iFili(detta.righe);
          /* Il disegno E i rami in parole. Il primo e' la forma della rete a
           * colpo d'occhio, i secondi si leggono sul telefono senza
           * ingrandire: una casa con ottanta apparecchi disegnata e' larga due
           * metri di schermo. Li conta lo stesso modulo, quindi non possono
           * dire cose diverse. */
          return si(id, {
            ...detta,
            fili,
            ...iRami(detta.righe, fili),
            svg: laMappaDisegnata(detta.righe, { scuro: detto.scuro === true }),
          });
        }
        case "ponte/zigbee/elenco":
          return si(id, await zigbee.elenco());
        /* La targa sta in `targa` e non in `id`: `id` e' il numero del
         * messaggio, e leggerlo qui vorrebbe dire provare a togliere dalla
         * rete un apparecchio che si chiama «7». */
        case "ponte/zigbee/elimina":
          /* `perForza` e' il secondo passo, quello che si chiede solo dopo che
           * il garbato ha fallito e con scritto cosa comporta (`zigbee.js`). */
          return si(id, await zigbee.elimina(detto.targa, { perForza: detto.perForza === true }));
        case "ponte/zigbee/rinomina":
          return si(id, await zigbee.rinomina(detto.dispositivo, detto.nome));
        default:
          return no(id, "unknown_command", `non conosco ${detto.type}`);
      }
    } catch (errore) {
      this.registro.attenzione(`zigbee: ${errore?.message || errore}`);
      return no(
        id,
        codiceDelPonte(errore, "zigbee_non_accettato"),
        String(errore?.message || errore),
      );
    }
  }

  /* La chat dell'app: **la stessa** di quella della plancia, e non passa da
   * GitHub — «la chat non deve passare per github, puoi utilizzare la stessa
   * chat della dashboardmodern v2».
   *
   * Prima apriva una issue come una segnalazione, e non andava: una
   * segnalazione e' un difetto che deve restare scritto e ritrovabile,
   * chiedere aiuto e' un'altra cosa — si incolla un pezzo di configurazione,
   * il nome delle proprie entita', a volte una foto di casa — e non si chiede
   * a nessuno di farlo su una pagina pubblica.
   *
   * La schermata dell'app resta la sua: legge una conversazione con dentro
   * dei fumetti, come faceva prima. Sotto, adesso, c'e' `chat.js`. */
  async _chatDellApp(detto) {
    const id = detto.id ?? null;
    const chat = this.chat;
    if (!chat) return no(id, "unknown_command", `non conosco ${detto.type}`);
    try {
      switch (detto.type) {
        /* Come sta la chat, senza uscire di casa: serve all'app per sapere
         * se questa e' la casa di chi risponde — e quindi se disegnare la
         * voce «Console» — senza chiedere la coda per scoprirlo. E' lo stesso
         * `chat/state` che riceve la finestra della plancia. */
        case "ponte/chat/stato":
          return si(id, chat.stato());
        case "ponte/chat/leggi": {
          /* Un centralino giu' non e' una schermata vuota: le parole che
           * c'erano si vedono ancora, e il guasto si dice **accanto** — nella
           * finestra della plancia e nell'app allo stesso modo. Senza questo
           * l'app mostrerebbe una conversazione vecchia con la faccia di una
           * aggiornata. */
          const filo = await chat.conversazione();
          return si(id, { chat: chat.comeLaVuoleLApp(), guaio: filo.error || "" });
        }
        case "ponte/chat/scrivi": {
          const testo = typeof detto.testo === "string" ? detto.testo.slice(0, 5000) : "";
          /* Delle molte misure che l'app manda insieme a una segnalazione, al
           * centralino della chat ne entra una: la sua versione, in fondo
           * all'etichetta. Il resto sta nell'app, sotto «Come va l'app», e si
           * incolla quando chi risponde lo chiede. */
          const app =
            detto.diagnostica && typeof detto.diagnostica === "object"
              ? String(detto.diagnostica.app ?? "")
              : "";
          await chat.scrivi(testo, { app });
          return si(id, chat.comeLaVuoleLApp());
        }
        /* Un allegato questa chat non lo prende: la sua porta passa parole. Si
         * dice, e si dice dove metterlo — una foto dentro una segnalazione ci
         * sta, ed e' il posto giusto per una prova. */
        case "ponte/chat/allega":
          return no(
            id,
            "not_supported",
            "La chat di assistenza passa parole. Una foto si allega a una segnalazione.",
          );
        default:
          return no(id, "unknown_command", `non conosco ${detto.type}`);
      }
    } catch (errore) {
      if (errore instanceof ChatHaDettoNo) return no(id, errore.codice, errore.message);
      this.registro.errore(`la chat dell'app e' andata storta: ${errore?.message || errore}`);
      return no(id, "ponte_chat", "non ha funzionato");
    }
  }

  async _segnalazioni(detto) {
    const id = detto.id ?? null;
    const mie = this.segnalazioni;
    if (!mie) return no(id, "unknown_command", `non conosco ${detto.type}`);
    const parola = (valore, massimo) =>
      typeof valore === "string" ? valore.slice(0, massimo) : "";
    try {
      switch (detto.type) {
        case "ponte/segnalazioni/elenco":
          return si(id, await mie.elenco({ aggiorna: detto.aggiorna === true }));
        case "ponte/segnalazioni/crea":
          return si(
            id,
            await mie.crea({
              tipo: parola(detto.tipo, 20),
              titolo: parola(detto.titolo, 200),
              corpo: parola(detto.corpo, 10000),
              /* Questo comando lo manda l'app, e nient'altro: la plancia ha
                 il suo. Da dove viene lo dice il ponte, non il telefono. */
              da: "app",
              diagnostica:
                detto.diagnostica && typeof detto.diagnostica === "object" ? detto.diagnostica : {},
            }),
          );
        case "ponte/segnalazioni/leggi":
          if (!Number.isFinite(Number(detto.numero)))
            return no(id, "invalid_format", "manca il numero");
          return si(id, await mie.leggi(Number(detto.numero)));
        case "ponte/segnalazioni/rispondi":
          if (!Number.isFinite(Number(detto.numero)))
            return no(id, "invalid_format", "manca il numero");
          return si(id, await mie.rispondi(Number(detto.numero), parola(detto.testo, 5000)));
        case "ponte/segnalazioni/allega": {
          if (!Number.isFinite(Number(detto.numero)))
            return no(id, "invalid_format", "manca il numero");
          const allegato = unAllegato(detto);
          if (!allegato) return no(id, "invalid_format", "manca il file, o non e' base64");
          return si(id, await mie.allega(Number(detto.numero), allegato));
        }
        default:
          return no(id, "unknown_command", `non conosco ${detto.type}`);
      }
    } catch (errore) {
      if (errore instanceof SenzaCentralino) return no(id, errore.codice, errore.message);
      if (errore instanceof CentralinoHaDettoNo) return no(id, errore.codice, errore.message);
      this.registro.errore(`segnalazione andata storta: ${errore?.message || errore}`);
      return no(id, "ponte_segnalazioni", "non ha funzionato");
    }
  }

  /* I comandi della finestra della plancia, tradotti.
   *
   * Gli errori si dicono come li dice il centralino — «hai troppe
   * segnalazioni aperte», «il centralino non risponde» — perche' quella
   * finestra li mostra tali e quali a chi ha appena premuto invia, e
   * «non_ha_funzionato» non gli dice cosa fare. */
  async _segnalazioniDellaPlancia(detto) {
    const id = detto.id ?? null;
    const mie = this.dallaPlancia;
    const parola = (valore, massimo) =>
      typeof valore === "string" ? valore.slice(0, massimo) : "";
    const ilNumero = () => Number(detto.number);

    /* I tre di chi risponde, e il cestino: si rifiutano con una frase. Non
     * sono comandi sconosciuti — la finestra ce li ha — sono comandi che da
     * qui non si fanno, e dirlo con parole e' diverso dal non risponderli. */
    if (TICKET_DI_CHI_RISPONDE.has(detto.type)) return no(id, "not_supported", NELLA_CONSOLE);
    if (detto.type === TICKET_BUTTA) return no(id, "not_supported", NIENTE_BOZZE);

    /* E i tre della firma: qui non c'e' niente da collegare, e si risponde
     * invece di far disegnare un errore rosso per una cosa che non serve. */
    if (TICKET_FIRMA.test(String(detto.type || ""))) return si(id, mie.laFirmaNonSiCollega());

    if (!this.segnalazioni) return no(id, "unknown_command", `non conosco ${detto.type}`);
    try {
      switch (detto.type) {
        case TICKET_ELENCO:
          return si(id, await mie.elenco());
        case TICKET_SINCRONIZZA:
          return si(id, await mie.sincronizza());
        case TICKET_NON_LETTI:
          return si(id, await mie.nonLetti());
        case TICKET_CREA:
          return si(
            id,
            await mie.crea({
              ticket_type: parola(detto.ticket_type, 20),
              title: parola(detto.title, 200),
              body: parola(detto.body, 10000),
              diagnostics:
                detto.diagnostics && typeof detto.diagnostics === "object" ? detto.diagnostics : {},
            }),
          );
        case TICKET_FILO:
          if (!Number.isFinite(ilNumero())) return no(id, "invalid_format", "manca il numero");
          return si(id, await mie.filo(ilNumero()));
        case TICKET_RISPONDI:
          if (!Number.isFinite(ilNumero())) return no(id, "invalid_format", "manca il numero");
          return si(id, await mie.rispondi(ilNumero(), parola(detto.message, 5000)));
        default:
          return no(id, "unknown_command", `non conosco ${detto.type}`);
      }
    } catch (errore) {
      if (errore instanceof SenzaCentralino) return no(id, errore.codice, errore.message);
      if (errore instanceof CentralinoHaDettoNo) return no(id, errore.codice, errore.message);
      this.registro.errore(
        `una segnalazione dalla plancia e' andata storta: ${errore?.message || errore}`,
      );
      return no(id, "ponte_segnalazioni", "non ha funzionato");
    }
  }

  async _catalogo(detto) {
    const id = detto.id ?? null;
    if (!this.catalogo) return no(id, "unknown_command", `non conosco ${detto.type}`);
    let deviceIds = null;
    if (detto.device_ids !== undefined) {
      if (
        !Array.isArray(detto.device_ids) ||
        detto.device_ids.length > DISPOSITIVI_MASSIMI ||
        !detto.device_ids.every(
          (uno) => typeof uno === "string" && uno.length > 0 && uno.length <= 64,
        )
      )
        return no(id, "invalid_format", "device_ids non valido");
      deviceIds = detto.device_ids;
    }
    /* Per nome (#382): la scheda delle macchine chiede di chi sono i sensori
     * che ha trovato, a lotti. */
    let entityIds = null;
    if (detto.entity_ids !== undefined) {
      if (
        !Array.isArray(detto.entity_ids) ||
        detto.entity_ids.length > ENTITA_MASSIME ||
        !detto.entity_ids.every(
          (uno) => typeof uno === "string" && uno.length >= 3 && uno.length <= 255,
        )
      )
        return no(id, "invalid_format", "entity_ids non valido");
      entityIds = detto.entity_ids;
    }
    try {
      return si(id, await this.catalogo.chiedi({ deviceIds, entityIds }));
    } catch (errore) {
      this.registro.attenzione(`catalogo non costruito: ${errore?.message || errore}`);
      return no(
        id,
        codiceDelPonte(errore, "ponte_catalogo"),
        String(errore?.message || "non ha funzionato"),
      );
    }
  }

  _elencoDelleFoto(detto) {
    const id = detto.id ?? null;
    if (!this.foto) return no(id, "unknown_command", `non conosco ${detto.type}`);
    const percorso = detto.path ?? "";
    if (typeof percorso !== "string" || percorso.length > 512)
      return no(id, "invalid_format", "percorso non valido");
    /* Da quale delle due cartelle: quella di Home Assistant — dove c'e' quello
     * che c'era gia' — o quella del ponte, dove finisce quello che si carica
     * dall'app.
     *
     * Senza dire niente si guarda in **quella di Home Assistant**, e non e'
     * una preferenza: chi chiede senza dire niente e' la maschera delle foto
     * della dashboard, e per lei `/local` vuol dire `config/www` di Home
     * Assistant. Prima si guardava nel ponte, e allora a chi ha duecento foto
     * in `config/www` la maschera diceva «la cartella config/www non esiste
     * ancora: creala» — rispondendo di un'altra cartella, e dando torto a una
     * persona che aveva ragione.
     *
     * Se la cartella di Home Assistant non e' montata — un manifesto senza
     * `homeassistant_config`, o un add-on aggiornato e non ancora riavviato —
     * si ripiega su quella del ponte: e' meglio mostrare le foto caricate
     * dall'app che non mostrare niente. */
    const diCasa =
      detto.root === "casa" || (detto.root !== "ponte" && Boolean(this.fotoDiCasa?.cE));
    const dove = diCasa ? this.fotoDiCasa : this.foto;
    if (!dove) return no(id, "not_found", "Questa cartella non c'e'");
    const elenco = dove.elenca(percorso);
    if (elenco === null) return no(id, "not_found", "La cartella non esiste dentro www");
    /* Quali cartelle si possono guardare: la maschera lo chiede una volta e
     * sa se mostrare il tasto «Home Assistant», invece di offrirlo e poi
     * dire che non c'e' niente. */
    return si(id, {
      ...elenco,
      root: diCasa ? "casa" : "ponte",
      roots: {
        ponte: Boolean(this.foto?.cE),
        casa: Boolean(this.fotoDiCasa?.cE),
      },
    });
  }

  /* Il modello 3D della Casa 3D (#440): vedi `modelli-3d.js`.
   *
   * SOLO CHI E' ENTRATO, come ogni commissione (lo ha gia' chiesto
   * `rispondi`). Leggerlo lo puo' chi vede almeno una plancia: e' un pezzo
   * di casa, non roba da dare a un filo qualunque. Caricarlo e toglierlo lo
   * puo' solo chi configura la plancia che lo usa — la stessa regola del
   * salvataggio della configurazione, dove poi il suo nome va a finire. */
  async _ilModello3d(detto, chiChiede = "", amministra = null, puoAmministrare = false) {
    const id = detto.id ?? null;
    const tipo = detto.type;
    const m = this.modelli3d;
    if (!m?.cE) return no(id, "unknown_command", `non conosco ${tipo}`);
    const chi = String(chiChiede || "").trim();
    if (!this._vedeQualchePlancia(chiChiede, amministra))
      return no(id, NIENTE_PER_TE, "in questa casa non ci sono plance per la tua utenza");
    try {
      if (tipo === MODELLO_LEGGI) {
        const letto = m.leggi(detto.modello, detto.da, detto.quanto);
        if (!letto) return no(id, "not_found", "questo modello non c'e'");
        const { byte, ...resto } = letto;
        return si(id, { ...resto, corpo: byte.toString("base64") });
      }
      const profilo = detto?.profile ?? PROFILO_PRINCIPALE;
      if (!(await this._puoConfigurare(profilo, chiChiede, puoAmministrare)))
        return no(id, "unauthorized", "il modello lo cambia solo chi configura questa plancia");
      if (tipo === MODELLO_TOGLI) return si(id, { tolto: m.togli(detto.modello) });
      if (tipo === MODELLO_INIZIA) {
        const adesso = Date.now();
        this._modelliCaricati ??= new Map();
        const fatti = (this._modelliCaricati.get(chi) || []).filter(
          (quando) => adesso - quando < FOTO_FINESTRA,
        );
        this._modelliCaricati.set(chi, fatti);
        if (fatti.length >= MODELLI_PER_FINESTRA)
          return no(
            id,
            "rate_limited",
            "Troppi modelli caricati di fila: riprova fra qualche minuto.",
          );
        return si(id, m.inizia({ chi, peso: detto.peso }));
      }
      if (tipo === MODELLO_PEZZO) {
        if (typeof detto.data !== "string" || !detto.data || detto.data.length > 1024 * 1024)
          return no(id, "invalid_format", "manca il pezzo");
        const byte = Buffer.from(detto.data, "base64");
        return si(id, m.pezzo({ chi, caricamento: detto.caricamento, indice: detto.indice, byte }));
      }
      const fatto = m.finisci({ chi, caricamento: detto.caricamento });
      this._modelliCaricati?.get(chi)?.push(Date.now());
      return si(id, fatto);
    } catch (errore) {
      if (!(errore instanceof ModelloRifiutato)) throw errore;
      /* Il codice di sempre per chi legge i codici, e il motivo per la plancia. */
      const rifiuto = no(
        id,
        errore.codice === "pieno" ? "storage_full" : "invalid_upload",
        errore.message,
      );
      rifiuto.error.motivo = errore.codice;
      return rifiuto;
    }
  }

  /* Le foto della cornice del tablet a muro: vedi `le-foto-del-riposo.js`.
   *
   * SOLO CHI E' ENTRATO, come ogni commissione (lo ha gia' chiesto
   * `rispondi`), e che vede almeno una plancia: sono foto di casa, non roba
   * da dare a un filo qualunque. Caricare e togliere stanno in
   * `SOLO_CHI_AMMINISTRA`, e `rispondi` li ha gia' fermati per chi non
   * amministra. Di qui esce solo quello che chiede chi e' di casa: nessuna
   * foto parte verso nessun altro posto. */
  _leFotoDelRiposo(detto, chiChiede = "", amministra = null) {
    const id = detto.id ?? null;
    const tipo = detto.type;
    const f = this.fotoDelRiposo;
    if (!f?.cE) return no(id, "unknown_command", `non conosco ${tipo}`);
    if (!this._vedeQualchePlancia(chiChiede, amministra))
      return no(id, NIENTE_PER_TE, "in questa casa non ci sono plance per la tua utenza");
    const quale = typeof detto.foto === "string" ? detto.foto : "";
    try {
      if (tipo === RIPOSO_ELENCO)
        return si(id, {
          foto: f.elenco(),
          al_massimo: f.quante,
          peso_massimo: f.massima,
        });
      if (tipo === RIPOSO_LEGGI) {
        const letta = f.leggi(quale, { mini: detto.mini === true });
        if (!letta) return no(id, "not_found", "Questa foto non c'e'.");
        return si(id, { foto: letta.id, tipo: letta.tipo, data: letta.byte.toString("base64") });
      }
      if (tipo === RIPOSO_TOGLI) return si(id, { tolta: f.togli(quale) });
      /* Il caricamento: quante per persona, come le altre foto, e poi i
       * controlli del magazzino. */
      const chi = String(chiChiede || "").trim();
      const adesso = Date.now();
      this._fotoDelRiposoCaricate ??= new Map();
      const caricate = (this._fotoDelRiposoCaricate.get(chi) || []).filter(
        (quando) => adesso - quando < FOTO_FINESTRA,
      );
      this._fotoDelRiposoCaricate.set(chi, caricate);
      if (caricate.length >= FOTO_PER_FINESTRA)
        return no(id, "rate_limited", "Troppe foto caricate di fila: riprova fra qualche minuto.");
      const byte = dalBase64(detto.data, f.massima);
      if (!byte) return no(id, "invalid_format", "manca la foto");
      const mini = detto.mini == null ? null : dalBase64(detto.mini, 128 * 1024);
      if (detto.mini != null && !mini) return no(id, "invalid_format", "la miniatura non si legge");
      const messa = f.carica(byte, detto.tipo, mini);
      caricate.push(adesso);
      return si(id, messa);
    } catch (errore) {
      if (!(errore instanceof FotoDelRiposoNo)) throw errore;
      const rifiuto = no(
        id,
        errore.codice === "piena" ? "storage_full" : "invalid_upload",
        errore.message,
      );
      rifiuto.error.motivo = errore.codice;
      return rifiuto;
    }
  }

  _caricaUnaFoto(detto, chiChiede = "") {
    const id = detto.id ?? null;
    if (!this.foto) return no(id, "unknown_command", `non conosco ${detto.type}`);
    /* Quante foto si caricano, per chi carica: una stanza alla volta ne vuole
     * qualcuna, non centinaia. Il tetto della cartella (`foto.js`,
     * `TETTO_DELLE_FOTO`) tiene il disco; questo tiene chi ci prova. */
    const chi = String(chiChiede || "").trim();
    const adesso = Date.now();
    this._fotoCaricate ??= new Map();
    const caricate = (this._fotoCaricate.get(chi) || []).filter(
      (quando) => adesso - quando < FOTO_FINESTRA,
    );
    if (caricate.length >= FOTO_PER_FINESTRA) {
      this._fotoCaricate.set(chi, caricate);
      return no(id, "rate_limited", "Troppe foto caricate di fila: riprova fra qualche minuto.");
    }
    if (typeof detto.filename !== "string" || !detto.filename || detto.filename.length > 255)
      return no(id, "invalid_format", "manca il nome del file");
    if (typeof detto.data !== "string" || !detto.data || detto.data.length > FOTO_MASSIMA * 2)
      return no(id, "invalid_format", "manca la foto");
    /* La cartella e' facoltativa e si sceglie da un elenco (`foto.js`,
     * `CARTELLE_DEI_CARICAMENTI`): un nome fuori elenco e' un no detto
     * chiaro, non una foto messa da un'altra parte. */
    const cartella = detto.cartella ?? "";
    if (cartella !== "" && !CARTELLE_DEI_CARICAMENTI.includes(cartella))
      return no(id, "invalid_format", "questa cartella non c'e' fra quelle delle foto");
    let byte;
    try {
      byte = Buffer.from(detto.data, "base64");
    } catch (_errore) {
      return no(id, "invalid_data", "La foto non e' leggibile.");
    }
    let messa;
    try {
      messa = this.foto.carica(detto.filename, byte, { cartella });
    } catch (errore) {
      if (errore instanceof CartellaDelleFotoPiena) return no(id, "storage_full", errore.message);
      throw errore;
    }
    if (!messa)
      return no(id, "invalid_upload", "Il file non e' un'immagine, o e' piu' grande di 10 MB.");
    caricate.push(adesso);
    this._fotoCaricate.set(chi, caricate);
    return si(id, messa);
  }

  /* Un pacco di file, in una commissione sola. Vedi [TIPO_MOLTI].
   *
   * Torna `{file: {<percorso>: {stato, tipo, corpo, compresso?}}}`. Un
   * percorso che non c'e' o che non si puo' avere torna dentro il pacco col
   * suo stato, come tornerebbe da solo: un file sbagliato non fa cadere gli
   * altri trentanove. Un percorso che **non c'e' affatto** nella risposta e'
   * uno che non ci stava, e si richiede.
   *
   * Di qui passano solo i file della plancia. Non e' avarizia: il pacco e'
   * fatto per l'elenco che scrive la pagina, e quell'elenco e' fatto di
   * moduli. Una chiamata REST dentro un pacco terrebbe fermi gli altri
   * trentanove ad aspettare Home Assistant, e non e' quello che serve. */
  async _molti(detto, chiChiede = "", amministra = null) {
    const id = detto?.id ?? null;
    const percorsi = detto?.percorsi;
    if (!Array.isArray(percorsi) || percorsi.length === 0) {
      return no(id, "not_allowed", "un pacco vuoto non e' un pacco");
    }
    if (percorsi.length > IN_UN_PACCO) {
      return no(id, "not_allowed", `in un pacco ci stanno ${IN_UN_PACCO} file`);
    }

    const senzaGzip = detto.senzaGzip === true;
    const file = {};
    let quanto = 0;
    for (const quale of percorsi) {
      if (typeof quale !== "string" || !quale.startsWith(`${BASE_DELLA_PLANCIA}/`)) {
        return no(id, "not_allowed", "nel pacco vanno solo i file della plancia");
      }
      if (quale in file) continue;
      const risposta = await this._http(
        { type: TIPO, metodo: "GET", percorso: quale, senzaGzip },
        chiChiede,
        amministra,
      );
      /* Un no che vale per tutto il pacco — «in questa casa non ci sono
       * plance per te» — e' un no per tutto il pacco: ripeterlo quaranta
       * volte non aggiunge niente a chi legge. */
      if (risposta.success !== true) return { ...risposta, id };
      const dentro = risposta.result;
      const pesa = typeof dentro?.corpo === "string" ? dentro.corpo.length : 0;
      /* Un file che da solo riempie un pacco — il pacchetto della plancia,
       * un megabyte compresso — non sale su un pacco che ha gia' dentro
       * qualcosa: resta fuori, chi l'ha chiesto lo richiede, e al giro dopo
       * viaggia da solo, spezzato dalla busta come ogni risposta grande
       * (`portiere.js`). Cosi' un pacco di piu' file resta nel telaio. */
      if (pesa >= UN_PACCO_PESA && quanto > 0) continue;
      quanto += pesa;
      file[quale] = dentro;
      if (quanto >= UN_PACCO_PESA) break;
    }
    return si(id, { file });
  }

  async _http(detto, chiChiede = "", amministra = null, puoAmministrare = false, ospite = null) {
    const id = detto?.id ?? null;
    const metodo = String(detto.metodo ?? "GET").toUpperCase();
    if (!METODI.has(metodo)) return no(id, "not_allowed", `il metodo ${metodo} non passa di qui`);

    /* Il percorso, guardato due volte: le lettere ammesse, e che non ci siano
     * `..` ne' barre o punti scritti in percentuale — sciolti quante volte
     * serve. `new URL` le scioglierebbe lui, e la strada uscirebbe da dove
     * doveva stare. */
    const percorso = detto.percorso;
    if (
      typeof percorso !== "string" ||
      !PERCORSO_BUONO.test(percorso) ||
      percorso.includes("..") ||
      !percorsoSenzaTrucchi(percorso)
    ) {
      return no(id, "not_allowed", "percorso non valido");
    }

    /* Se chi chiede sa aprire il gzip. Un browser no, e lo dice. */
    const senzaGzip = detto.senzaGzip === true;

    let corpo = null;
    if (detto.corpo != null) {
      if (typeof detto.corpo !== "string") return no(id, "not_allowed", "corpo non valido");
      corpo = Buffer.from(detto.corpo, "base64");
      if (corpo.length > CORPO_MASSIMO) return no(id, "not_allowed", "corpo troppo grande");
    }

    /* Le foto caricate dalla plancia stanno nel ponte. */
    if (percorso.startsWith(`${BASE_DELLE_FOTO}/`) && this.foto) {
      const { stato, tipo, corpo: letto } = this.foto.leggi(percorso);
      return si(id, impacchetta(stato, tipo, letto, { senzaGzip }));
    }

    /* E `/local/…` e' la cartella `www` di Home Assistant.
     *
     * Dentro Home Assistant quell'indirizzo lo serve Home Assistant stessa, e
     * la plancia lo usa da sempre. Nell'app la plancia gira dietro il
     * servitore, e li' quell'indirizzo non porta da nessuna parte: se lo
     * serve il ponte, dal disco, e la stessa configurazione mostra la stessa
     * foto in tutti e due i posti. Sola lettura, e solo immagini. */
    if (percorso.startsWith(`${BASE_DI_CASA}/`) && this.fotoDiCasa) {
      const { stato, tipo, corpo: letto } = this.fotoDiCasa.leggi(percorso);
      return si(id, impacchetta(stato, tipo, letto, { senzaGzip }));
    }

    /* I file della plancia non si servono a chi non vede nessuna plancia.
     *
     * Il rifiuto di `ponte/plancia` da solo non basterebbe: l'app, quando il
     * ponte dice di no, va a cercare la plancia fra i pannelli di Home
     * Assistant — ed e' giusto che lo faccia, perche' e' cosi' che trova
     * quella servita dall'integrazione — ma allora la porta si riapriva da
     * un'altra parte. Senza i file, non c'e' plancia da nessuna strada. */
    if (
      percorso.startsWith("/dashboardmodern_static/") &&
      !this._vedeQualchePlancia(chiChiede, amministra)
    ) {
      return no(id, NIENTE_PER_TE, "in questa casa non ci sono plance per la tua utenza");
    }

    /* I file della plancia stanno qui, nell'add-on: non si va da nessuna
     * parte. Il metodo non conta, e' un file. */
    if (percorso.startsWith("/dashboardmodern_static/") && this.plancia?.cE) {
      const { stato, tipo, corpo: letto } = this.plancia.leggi(percorso);
      return si(id, impacchetta(stato, tipo, letto, { senzaGzip }));
    }

    const dove = await this._dove(percorso);
    if (!dove) {
      return no(id, "not_allowed", "di qui passano solo /api/, /dashboardmodern_static/ e /local/");
    }

    /* Le telecamere: quattro promesse, e dove si mantengono.
     *
     * 1. **Solo a chi e' entrato.** Un fotogramma si serve solo a una persona
     *    che Home Assistant conosce ed e' attiva adesso: il telefono abbinato
     *    e intestato a un utente vivo, sul filo cifrato (`ponte.js`), o chi ha
     *    aperto la plancia da Home Assistant, con la sua sessione (l'ingress
     *    scrive chi e', `server.js`; la pagina non lo puo' cambiare). Chi non
     *    si sa chi sia — un telefono abbinato prima che i telefoni si
     *    intestassero a qualcuno, l'ingress che non ha detto niente — una
     *    telecamera non la vede: «non si sa» non e' un si'. Un utente tolto o
     *    spento in Home Assistant non la vede dal momento in cui l'elenco
     *    degli utenti lo dice (`_vedeLeTelecamere`), anche col filo ancora
     *    aperto. E se Home Assistant non sa dire chi c'e', si dice di no.
     *
     * 2. **Il ponte non tiene niente.** I byte arrivano da Home Assistant e
     *    ripartono verso chi li ha chiesti, dentro questa risposta e basta: non
     *    si scrivono sul disco, non si tengono in memoria per il giro dopo,
     *    non finiscono nei registri, nel rapporto, nella console o nel
     *    cruscotto. Nemmeno l'indirizzo intero: dentro c'e' il gettone della
     *    telecamera, e nei registri va solo la via (`viaDaScrivere`).
     *    L'unica cosa che resta e' il mini video del movimento, e solo per chi
     *    l'ha acceso nell'app (`i-filmati.js`): sul disco ci va chiuso con una
     *    chiave che il ponte dimentica subito e che ha solo la notifica, cifrata
     *    per il telefono. Il ponte da solo non lo sa aprire; lo apre il telefono
     *    di un utente entrato e attivo, e solo se quella telecamera la vede
     *    (`ponte/notifiche/filmato`, `notifiche.js`).
     *
     * 3. **Le plance riservate restano riservate.** Una telecamera (o la sua
     *    immagine `image.*`) che sta solo in una plancia che chi chiede non
     *    vede gli resta chiusa (`telecamereChiuse`, `dogana.js`): qui, sul
     *    filo del telefono e — da adesso — anche dentro Home Assistant
     *    (`cucitura.js`). Chi amministra Home Assistant le vede tutte, come in
     *    Home Assistant.
     *
     * 4. **Nessun lasciapassare lungo.** Dal telefono le vie delle telecamere
     *    non si fanno firmare: il ponte risponde col percorso nudo, e ogni
     *    fotogramma ripassa da qui, dove queste regole si riguardano a ogni
     *    domanda. Dentro Home Assistant una firma serve e si fa, ma vale al
     *    massimo dieci minuti (`FIRMA_MASSIMA_S`, `dogana.js`). Il gettone
     *    che Home Assistant mette in `entity_picture` e' suo, e lo cambia lui
     *    ogni cinque minuti.
     *
     * Il 501 del flusso MJPEG viene dopo tutto questo: prima si guarda chi
     * chiede, poi cosa. */
    if (
      (eUnaViaDelleTelecamere(percorso) || /^\/api\/hls\//i.test(percorso)) &&
      ((ospite && ospite.permessi?.telecamere !== true) ||
        !(await this._vedeLeTelecamere(chiChiede)))
    ) {
      return no(id, "unauthorized", "le telecamere si mostrano solo a chi e' entrato in casa");
    }

    /* Le vie REST di Home Assistant passano dalla stessa dogana dei messaggi
     * sul filo: il segno che le apre e' quello del Supervisor. */
    if (percorso.startsWith("/api/")) {
      const vietata = perLaVia({
        metodo,
        percorso,
        amministra: puoAmministrare === true,
        telecamereChiuse:
          puoAmministrare === true ? null : this.telecamereChiuse(chiChiede, amministra),
        ospite,
      });
      if (vietata) return no(id, "unauthorized", vietata);
    }

    /* Il flusso MJPEG di una telecamera non passa di qui.
     *
     * `ponte/http` porta una risposta intera, dentro una risposta sola; un
     * MJPEG e' una risposta che non finisce. Andarlo a prendere voleva dire
     * tenere occupato uno degli otto posti delle commissioni finche' il flusso
     * non arrivava al limite — mezzo minuto o piu' — mentre le istantanee
     * delle altre telecamere aspettavano in fila dietro di lui. Si dice di no
     * subito, con un 501 che la plancia legge come «flusso non disponibile» e
     * le fa tornare alle istantanee. (La dogana ha gia' guardato chi chiede:
     * questo no vale per tutti, anche per chi la telecamera la puo' vedere.) */
    if (/^\/api\/camera_proxy_stream\//i.test(percorso)) {
      return si(
        id,
        impacchetta(501, "text/plain; charset=utf-8", Buffer.from("il flusso non passa dal filo"), {
          senzaGzip,
        }),
      );
    }

    const intestazioni = { ...dove.intestazioni, "accept-encoding": "identity" };
    const tipoDelCorpo = detto.tipo;
    if (corpo && typeof tipoDelCorpo === "string") intestazioni["content-type"] = tipoDelCorpo;

    await this._ilMioTurno();
    try {
      const {
        stato,
        tipo,
        corpo: ricevuto,
      } = await this.scarica({
        url: dove.url,
        metodo,
        intestazioni,
        corpo,
        insicuro: dove.insicuro,
        massimo: RISPOSTA_MASSIMA,
        attesa: ATTESA,
      });
      /* I gettoni delle telecamere escono anche dalle risposte REST
       * (`GET /api/states`, `/api/history/…`), come dal filo (`ponte.js`,
       * `senzaIGettoniDelleTelecamere`): senza un utente tutti, per chi non
       * amministra quelli delle telecamere che non vede. */
      const pulito =
        percorso.startsWith("/api/") && /json/i.test(String(tipo || ""))
          ? this._senzaIGettoni(ricevuto, chiChiede, amministra, puoAmministrare)
          : ricevuto;
      return si(id, impacchetta(stato, tipo, pulito, { senzaGzip }));
    } catch (errore) {
      this.registro.attenzione(
        `commissione fallita (${metodo} ${viaDaScrivere(percorso)}): ${errore?.message || errore}`,
      );
      return no(id, "ponte_http", String(errore?.message || "non ha funzionato"));
    } finally {
      this._finito();
    }
  }

  /* Il corpo JSON di una risposta di Home Assistant senza i gettoni delle
   * telecamere chiuse a chi chiede. Chi amministra (ed e' entrato) le vede
   * tutte; un corpo senza gettoni torna com'era. */
  _senzaIGettoni(corpo, chiChiede = "", amministra = null, puoAmministrare = false) {
    const chi = String(chiChiede || "").trim();
    if (chi && puoAmministrare === true) return corpo;
    const testo = Buffer.isBuffer(corpo) ? corpo.toString("utf8") : String(corpo ?? "");
    if (!testo.includes("token")) return corpo;
    const chiuse = chi ? this.telecamereChiuse(chi, amministra) : TUTTE_CHIUSE;
    const pulito = senzaIGettoniDelleTelecamere(testo, chiuse);
    return pulito === testo ? corpo : Buffer.from(pulito, "utf8");
  }

  /* Il video dritto da go2rtc.
   *
   * `ponte/go2rtc/stato` dice quali, fra le telecamere che la pagina nomina,
   * go2rtc le ha: un elenco di entita', senza i nomi dei flussi.
   * `ponte/go2rtc/offerta` porta a go2rtc l'offerta WebRTC di chi guarda e
   * ne riporta la risposta.
   *
   * La pagina nomina sempre l'ENTITA', mai il flusso: quale flusso sia lo
   * decide il ponte (`flussoDellaTelecamera`), dalle plance che chi chiede
   * vede. E prima guarda chi chiede, come ogni strada delle telecamere:
   * una persona di Home Assistant attiva adesso, non un ospite senza il
   * permesso, e non una telecamera di una plancia che non e' sua. */
  async _go2rtc(detto, chiChiede = "", amministra = null, puoAmministrare = false, ospite = null) {
    const id = detto?.id ?? null;
    const tipo = detto?.type;
    const spento = !this.go2rtc?.acceso;
    if (tipo === GO2RTC_STATO && spento) return si(id, { acceso: false, telecamere: [] });
    if (spento) return no(id, "not_found", "go2rtc non e' configurato");
    if (
      (ospite && ospite.permessi?.telecamere !== true) ||
      !(await this._vedeLeTelecamere(chiChiede))
    ) {
      return no(id, "unauthorized", "le telecamere si mostrano solo a chi e' entrato in casa");
    }
    const chiuse = puoAmministrare === true ? null : this.telecamereChiuse(chiChiede, amministra);
    const aperta = (entita) => ENTITA_TELECAMERA.test(entita) && !chiuse?.has(entita);
    const scritti = this._iFlussiScritti(chiChiede, amministra, puoAmministrare === true);
    const flussi = await this.go2rtc.flussi();
    const flussoDi = (entita) =>
      aperta(entita) ? flussoDellaTelecamera(entita, { flussi, ...scritti }) : "";

    if (tipo === GO2RTC_STATO) {
      const chieste = Array.isArray(detto?.entita) ? detto.entita.slice(0, ENTITA_MASSIME) : [];
      const telecamere = [];
      for (const una of chieste) {
        const entita = typeof una === "string" ? una.trim().toLowerCase() : "";
        if (entita && !telecamere.includes(entita) && flussoDi(entita)) telecamere.push(entita);
      }
      return si(id, { acceso: true, telecamere });
    }

    const entita = typeof detto?.entity_id === "string" ? detto.entity_id.trim().toLowerCase() : "";
    if (!ENTITA_TELECAMERA.test(entita)) return no(id, "invalid_format", "quale telecamera?");
    if (chiuse?.has(entita))
      return no(id, "unauthorized", "quella telecamera sta in una plancia che non e' tua");
    const nome = flussoDi(entita);
    if (!nome) return no(id, "not_found", "go2rtc quella telecamera non ce l'ha");
    try {
      return si(id, { answer: await this.go2rtc.rispondi(nome, detto?.offer) });
    } catch (errore) {
      const codice = errore instanceof Go2rtcNo ? errore.code : "go2rtc";
      /* Nel registro va che non ha funzionato, non quale telecamera. */
      if (codice !== "invalid_format" && codice !== "not_found")
        this.registro.attenzione(`go2rtc: la trattativa non e' riuscita (${codice})`);
      return no(id, codice, String(errore?.message || "go2rtc non ha risposto"));
    }
  }

  /* I nomi dei flussi scritti nelle plance: quelli delle plance che chi
   * chiede VEDE valgono per aprire, quelli di tutte servono a non indovinare
   * un nome che e' di un'altra telecamera. Una plancia che non si legge non
   * apre niente e non chiude niente: restano i nomi delle altre. */
  _iFlussiScritti(chiChiede = "", amministra = null, leVedeTutte = false) {
    const dichiarati = new Map();
    const diChi = new Map();
    let tutte = [];
    try {
      tutte = this.plance && this.configurazione ? this.plance.elenco() : [];
    } catch (_errore) {
      tutte = [];
    }
    for (const una of tutte) {
      let valori = null;
      try {
        valori = this.configurazione.leggi(una.profilo)?.snapshot?.values;
      } catch (_errore) {
        continue;
      }
      /* Chi amministra le telecamere le vede tutte, come in Home Assistant:
       * per lui vale il nome scritto in qualunque plancia. */
      const vista = leVedeTutte || laVede(una, chiChiede, amministra);
      for (const [entita, nome] of flussiScritti(valori)) {
        if (!diChi.has(nome)) diChi.set(nome, new Set());
        diChi.get(nome).add(entita);
        if (!vista) continue;
        if (!dichiarati.has(entita)) dichiarati.set(entita, []);
        if (!dichiarati.get(entita).includes(nome)) dichiarati.get(entita).push(nome);
      }
    }
    return { dichiarati, diChi };
  }

  /* Se chi chiede puo' vedere una telecamera: una persona di Home Assistant,
   * attiva adesso (la regola 1 qui sopra, in `_http`). L'elenco degli utenti
   * lo tiene `utenti.js` per un po', quindi non e' una domanda a Home
   * Assistant per ogni fotogramma. */
  async _vedeLeTelecamere(chiChiede) {
    const chi = String(chiChiede || "").trim();
    if (!chi || typeof this.utenti?.eVivo !== "function") return false;
    try {
      return (await this.utenti.eVivo(chi)) === true;
    } catch (_errore) {
      return false;
    }
  }

  async _dove(percorso) {
    if (percorso.startsWith("/api/")) {
      /* Il filo con Home Assistant passa di qui: `/api/websocket` non e' una
       * cosa che si scarica. */
      if (percorso === "/api/websocket" || percorso.startsWith("/api/websocket?")) return null;
      const url = dentroLaVia(this.casa.indirizzo, percorso, "/api/");
      if (!url) return null;
      return {
        url,
        intestazioni: { authorization: `Bearer ${this.casa.segno}` },
        insicuro: false,
      };
    }
    if (percorso.startsWith("/dashboardmodern_static/")) {
      const base = await this.casa.doveStaLaPlancia();
      const url = dentroLaVia(base, percorso, "/dashboardmodern_static/");
      if (!url) return null;
      return { url, intestazioni: {}, insicuro: base.startsWith("https:") };
    }
    return null;
  }

  _ilMioTurno() {
    if (this._inCorso < this.insieme) {
      this._inCorso += 1;
      return Promise.resolve();
    }
    return new Promise((tocca) => this._coda.push(tocca));
  }

  _finito() {
    const prossimo = this._coda.shift();
    if (prossimo) prossimo();
    else this._inCorso -= 1;
  }
}

/* L'indirizzo intero, e solo se resta dove deve.
 *
 * Il percorso e' gia' stato guardato, ma quello che conta e' dove va a finire
 * la richiesta: si compone l'indirizzo, lo si fa leggere a `new URL` — che e'
 * quello che poi usera' chi scarica — e si guarda che sia rimasto sulla stessa
 * macchina e sotto la stessa cartella. Se no `null`, e non si va da nessuna
 * parte. */
export function dentroLaVia(base, percorso, sotto) {
  let radice;
  let intero;
  try {
    radice = new URL(String(base));
    intero = new URL(`${String(base).replace(/\/+$/, "")}${percorso}`);
  } catch (_errore) {
    return null;
  }
  const prefisso = `${radice.pathname.replace(/\/+$/, "")}${sotto}`;
  if (intero.origin !== radice.origin) return null;
  if (!intero.pathname.startsWith(prefisso)) return null;
  return intero.toString();
}

/* Il corpo in base64, compresso se e' testo. Chi lo riceve guarda
 * `compresso` e sa cosa fare.
 *
 * Con `senzaGzip` non si comprime: e' quello che chiede l'app quando gira in
 * un **browser**, dove il gzip non si apre — `dart:io` non c'e', e mettersi in
 * casa un decompressore per una cosa che si puo' semplicemente non fare e' il
 * modo lungo. Sulla rete di casa qualche byte in piu' non si sente; fuori casa
 * e' il prezzo di poter guardare la casa da un browser. Chi non lo chiede —
 * cioe' ogni telefono — riceve quello che riceveva prima. */
/* Un percorso come si scrive nei registri: la via e basta. Dopo il `?` ci
 * sono il gettone di una telecamera, una firma, a volte il nome di qualcuno —
 * cose che in un registro non devono stare. */
export function viaDaScrivere(percorso) {
  return String(percorso || "").split("?")[0];
}

export function impacchetta(stato, tipo, corpo, { senzaGzip = false } = {}) {
  const dati = Buffer.isBuffer(corpo) ? corpo : Buffer.from(corpo ?? "");
  const tipoPulito = String(tipo || "application/octet-stream");
  if (!senzaGzip && DA_COMPRIMERE.test(tipoPulito) && dati.length >= ALMENO) {
    return { stato, tipo: tipoPulito, corpo: gzipSync(dati).toString("base64"), compresso: "gzip" };
  }
  return { stato, tipo: tipoPulito, corpo: dati.toString("base64") };
}

/* Scaricare con `node:http` e non con `fetch`, per una ragione sola: Home
 * Assistant con il TLS acceso serve i file su `https://172.30.32.1:8123`, con
 * un certificato che parla di un altro nome. Sulla rete fra i contenitori
 * quel certificato non dice niente a nessuno, e `fetch` non ha un modo pulito
 * di lasciarlo passare per una richiesta sola. */
export function scaricaDavvero({
  url,
  metodo = "GET",
  intestazioni = {},
  corpo = null,
  insicuro = false,
  massimo = RISPOSTA_MASSIMA,
  attesa = ATTESA,
}) {
  return new Promise((riuscito, fallito) => {
    const dove = new URL(url);
    const richiesta = dove.protocol === "https:" ? richiestaHttps : richiestaHttp;
    const pezzi = [];
    let quanto = 0;
    const chiamata = richiesta(
      dove,
      {
        method: metodo,
        headers: intestazioni,
        timeout: attesa,
        ...(dove.protocol === "https:" ? { rejectUnauthorized: !insicuro } : {}),
      },
      (risposta) => {
        risposta.on("data", (pezzo) => {
          quanto += pezzo.length;
          if (quanto > massimo) {
            risposta.destroy(new Error("risposta troppo grande"));
            return;
          }
          pezzi.push(pezzo);
        });
        risposta.on("end", () =>
          riuscito({
            stato: risposta.statusCode ?? 0,
            tipo: risposta.headers["content-type"] || "application/octet-stream",
            corpo: Buffer.concat(pezzi),
            /* Le intestazioni servono a chi deve seguire un salto di
             * indirizzo: senza `location` un 301 e' una risposta riuscita con
             * dentro niente. */
            intestazioni: risposta.headers,
          }),
        );
        risposta.on("error", fallito);
      },
    );
    chiamata.on("timeout", () =>
      chiamata.destroy(new Error("Home Assistant non ha risposto in tempo")),
    );
    chiamata.on("error", fallito);
    if (corpo) chiamata.write(corpo);
    chiamata.end();
  });
}
