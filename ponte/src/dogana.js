/* La dogana: quello che un telefono o una pagina possono chiedere a Home
 * Assistant passando dal ponte.
 *
 * Il filo che il ponte apre verso Home Assistant e' aperto col segno del
 * Supervisor, e per Home Assistant quel segno e' un amministratore. Finche' il
 * ponte girava i messaggi senza guardarli, chiunque stesse dall'altra parte —
 * un telefono intestato a un bambino, una pagina della plancia aperta da un
 * ospite — parlava con Home Assistant **con i poteri dell'add-on**: poteva
 * farsi un gettone lungo, leggere e cambiare gli utenti, chiedere al
 * Supervisor quello che al Supervisor si chiede. Il limite non stava in quello
 * che chiedeva, stava nella sua buona volonta'.
 *
 * Qui il limite si scrive. Tre regole, in quest'ordine:
 *
 *  1. **Quello che non passa per nessuno**, nemmeno per chi amministra: un
 *     telefono si perde, e un telefono perso non deve essere una chiave della
 *     macchina, ne' una chiave di Home Assistant per conto di qualcun altro.
 *     Non lo usano ne' l'app ne' la plancia, e chi lo vuole ce l'ha dentro
 *     Home Assistant, con la sua utenza. Sono:
 *      - le credenziali: fabbricare o buttare gettoni, gli utenti e le loro
 *        password;
 *      - il Supervisor e i backup, per nessuna delle loro strade
 *        (`supervisor/`, `hassio/`, `backup/`, `/api/hassio…`,
 *        `/api/backup…`, e i servizi qui sotto);
 *      - i servizi che eseguono comandi sulla macchina o parlano al
 *        Supervisor (`hassio`, `backup`, `shell_command`, `python_script`,
 *        `pyscript`, `command_line`), e `homeassistant.stop`. Riavviare la
 *        casa si puo' — e' un tasto dell'app — ma spegnerla no: con il
 *        Supervisor resta giu' finche' qualcuno non la riaccende dalla
 *        macchina, e dall'app non si riaccende;
 *      - **scrivere quello che poi gira da solo**, che e' la strada lunga per
 *        arrivare agli stessi posti. Le automazioni, gli script e le scene
 *        (REST `/api/config/{automation,script,scene}/…`, tutto tranne
 *        leggerli) e i blueprint su cui si reggono girano come Home
 *        Assistant, e il controllo sui servizi qui sotto non li vede mai:
 *        un'automazione scritta con dentro `hassio.addon_stdin` e fatta
 *        partire con `automation.trigger` passerebbe tutto quello che qui si
 *        ferma. Per lo stesso motivo non passa un copione scritto al momento
 *        (`execute_script`). Le automazioni della plancia passano da un'altra
 *        porta, `ponte/automazioni/salva`, che non riceve una configurazione
 *        ma la forma della plancia, e la configurazione la scrive il
 *        traduttore coi servizi che sceglie lui (`servizioPermesso`). Le risorse e le configurazioni delle dashboard di
 *        Home Assistant (`lovelace/resources/*`, `lovelace/config/save` e
 *        `/delete`) sono programmi che girano nel browser di chiunque apra
 *        Home Assistant, anche di chi lo amministra davvero; i pacchetti di
 *        HACS (`hacs/…`) sono codice che Home Assistant esegue al prossimo
 *        avvio, e cosi' quelli del Marketplace (`marketplace/…`), compreso
 *        il suo avviso, che e' un consenso e si da' solo da
 *        `ponte/marketplace/accetta`; e un'integrazione nuova o riconfigurata
 *        (`/api/config/config_entries/…/flow`) e' un pezzo di casa che si
 *        mette su senza che nessuno lo veda.
 *  2. **Chi amministra** passa con tutto il resto, com'era. Un telefono
 *     abbinato prima che i telefoni si intestassero a qualcuno non amministra
 *     piu' (`_amministra` in `ponte.js`), e non vede telecamere
 *     (`senzaTelecamere`).
 *  3. **Chi non amministra** passa solo con quello che l'app e la plancia
 *     usano davvero per guardare e usare la casa: gli stati, i servizi, lo
 *     storico, le telecamere, i registri in lettura. E' un elenco e non un
 *     divieto: un comando nuovo di Home Assistant resta fuori finche' qualcuno
 *     non decide che puo' entrare.
 *
 * ─── Quello che chi amministra usa davvero, e che deve passare ───────────
 *
 * La regola 1 si e' scritta dopo aver cercato cosa mandano per davvero l'app
 * (`app/lib`), la plancia (`ponte/plancia/src` e `legacy/`) e il ponte
 * stesso: un divieto che rompe un tasto e' un divieto che prima o poi
 * qualcuno toglie. Di qui, da chi amministra, passano:
 *
 *  - le letture: `get_states`, `get_config`, `get_services`, `get_panels`,
 *    `subscribe_events` e `subscribe_entities`, i registri
 *    (`config/*_registry/list`), lo storico e le statistiche, le telecamere
 *    (`camera/*`), i media, `frontend/get_user_data`;
 *  - dalla plancia, `frontend/set_user_data` e il calendario
 *    (`calendar/event/*`);
 *  - `call_service` sui domini delle cose di casa, preso dall'entita' che si
 *    tocca — anche `scene.turn_on`, `script.turn_on`,
 *    `homeassistant.turn_on/turn_off/toggle` — e `update.install`, che la
 *    tessera degli aggiornamenti della plancia preme da se';
 *  - `auth/sign_path` sulle vie delle telecamere (anche `/api/webrtc/ws`),
 *    delle immagini e del calendario;
 *  - REST, da `ponte/http`: `/api/camera_proxy/` e `/api/image_proxy/` (solo
 *    a una persona di Home Assistant attiva, `commissioni.js`; il flusso
 *    `/api/camera_proxy_stream/` risponde 501), `/api/calendars/`,
 *    `/api/image/serve/`, `POST /api/image/upload`, `/api/history/period/`.
 *
 * Altre cose da amministratore non passano di qui, perche' le fa il ponte coi
 * suoi comandi e sul filo suo, con le sue regole su chi amministra
 * (`commissioni.js`, `SOLO_CHI_AMMINISTRA`): il riavvio di Home Assistant e
 * l'installazione di un aggiornamento dall'app (`ponte/aggiornamenti/*`), la
 * rete Zigbee (`ponte/zigbee/*`), le plance e la loro configurazione
 * (`ponte/plance/*`, `dashboardmodern/config/*`), e le voci fra le «Plance» di
 * Home Assistant con la loro risorsa e la loro configurazione, che scrive
 * `plance-in-casa.js`. Nessun pezzo dell'app o della plancia scrive di qui
 * automazioni, script, scene, blueprint, risorse o configurazioni delle
 * dashboard di Home Assistant, ne' aggiunge integrazioni o tocca HACS; e
 * nessuno cambia di qui i registri o le preferenze dell'energia, che pero'
 * restano a chi amministra perche' non fanno girare niente.
 * `homeassistant.restart` diretto resta anche lui: e' lo stesso potere del
 * tasto dell'app.
 *
 * Un no si dice come lo direbbe Home Assistant — `{id, type: "result",
 * success: false, error}` — cosi' chi ha chiesto riceve una risposta e non
 * resta ad aspettare per sempre.
 */

/* ─── Chi non passa mai ────────────────────────────────────────────────── */

/* I comandi che non passano per nessuno. Un prefisso finisce con `/`. */
const MAI = Object.freeze([
  /* Le credenziali: fabbricarle, buttarle, elencarle. */
  "auth/long_lived_access_token",
  "auth/delete_refresh_token",
  "auth/delete_all_refresh_tokens",
  "auth/refresh_tokens",
  "auth/refresh_token_set_expiry",
  "config/auth/",
  "config/auth_provider_homeassistant/",
  "application_credentials/",
  /* Il Supervisor e i backup, per nessuna strada. */
  "supervisor/",
  "hassio/",
  "backup/",
  /* Un copione scritto al momento: puo' chiamare qualunque servizio, cioe'
   * anche quelli qui sotto. */
  "execute_script",
  /* I programmi delle pagine di Home Assistant. Una risorsa e' un file
   * JavaScript che il browser di chiunque apra Home Assistant carica ed
   * esegue con la sua sessione — anche quello di chi lo amministra davvero,
   * che da li' puo' tutto, Supervisor compreso. La configurazione di una
   * dashboard fa lo stesso dove c'e' una scheda che esegue quello che ha
   * scritto dentro (una `custom:button-card` coi suoi `[[[ … ]]]`). Leggerle
   * resta per tutti; scriverle no. */
  "lovelace/resources/create",
  "lovelace/resources/update",
  "lovelace/resources/delete",
  "lovelace/config/save",
  "lovelace/config/delete",
  /* I blueprint: sono il corpo delle automazioni che li usano, e
   * riscriverne uno vuol dire riscrivere quelle automazioni senza passare
   * dalla porta REST, che qui sotto e' chiusa. Leggerli resta. */
  "blueprint/save",
  "blueprint/import",
  "blueprint/delete",
  /* HACS scarica e installa codice che Home Assistant esegue al prossimo
   * avvio, e il riavvio un telefono di chi amministra lo sa chiedere. */
  "hacs/",
  /* E il Marketplace, che da Home Assistant 2026.11 e' HACS dentro Home
   * Assistant: `marketplace/repository/install` e' lo stesso scaricare codice.
   * Sopra tutto `marketplace/warning/accept`, che e' un **consenso** e vale
   * per l'utente del ponte: si da' solo da `ponte/marketplace/accetta`, con la
   * persona che preme il tasto apposta (`l-avviso-del-marketplace.js`), mai
   * girando un messaggio della pagina o del telefono. Gli aggiornamenti
   * passano lo stesso: sono `update.install`, un servizio. */
  "marketplace/",
]);

/* Di `auth/…` passa una cosa sola: la firma di un indirizzo, che serve alle
 * telecamere e al calendario. Tutto il resto di quella famiglia e' roba di
 * credenziali. */
const DI_AUTH_PASSA = new Set(["auth/sign_path"]);

/* I servizi che eseguono qualcosa sulla macchina, o parlano al Supervisor.
 *
 * `backup` e' l'integrazione dei backup di Home Assistant: su una casa col
 * Supervisor i backup li fa per mano sua, ed e' l'altra strada per arrivare
 * dove `hassio.backup_full` e `backup/` non arrivano. Nessun pezzo dell'app o
 * della plancia la chiama. */
const DOMINI_MAI = new Set([
  "hassio",
  "backup",
  "shell_command",
  "python_script",
  "pyscript",
  "command_line",
]);

/* E uno solo, per nome, di un dominio che per il resto passa: spegnere Home
 * Assistant. `homeassistant.restart` invece resta a chi amministra — l'app ha
 * il suo tasto per riavviare, e la casa torna da sola — mentre una casa
 * spenta col Supervisor resta spenta finche' qualcuno non la riaccende dalla
 * macchina, e dall'app non si riaccende. */
const SERVIZI_MAI = new Set(["homeassistant.stop"]);

/* ─── Chi non amministra ───────────────────────────────────────────────── */

/* Quello che usano l'app e la plancia: la lista si e' fatta cercando i
 * comandi che mandano davvero (`app/lib`, `ponte/plancia`), e tenendo solo
 * quelli che leggono o usano la casa. */
const PER_TUTTI = new Set([
  "ping",
  "supported_features",
  "get_states",
  "get_config",
  "get_services",
  "get_panels",
  "call_service",
  "subscribe_events",
  "unsubscribe_events",
  "subscribe_entities",
  "config/area_registry/list",
  "config/floor_registry/list",
  "config/device_registry/list",
  "config/entity_registry/list",
  "config/entity_registry/list_for_display",
  "config/label_registry/list",
  "history/history_during_period",
  "history/stream",
  "recorder/statistics_during_period",
  "recorder/list_statistic_ids",
  "recorder/get_statistics_metadata",
  "camera/stream",
  "camera/capabilities",
  "camera_thumbnail",
  "camera/webrtc/offer",
  "camera/webrtc/candidate",
  "camera/webrtc/get_client_config",
  "camera/web_rtc_offer",
  "media_source/browse_media",
  "media_source/resolve_media",
  /* Cosa ha da offrire un lettore: le playlist di Music Assistant, le stazioni
   * di Sonos. E' la domanda che la scheda Musica manda per far scegliere cosa
   * suonare; senza, da dentro il pannello e da Nabu Casa la finestra si
   * aprirebbe su «Message type not permitted through the bridge». Legge e non
   * cambia niente, come le altre di questo elenco: quello che poi si suona
   * passa per «call_service», che qui c'e' gia'. */
  "media_player/browse_media",
  /* La ricerca dentro il lettore (Music Assistant, e con lui Deezer): come la
   * domanda qui sopra legge e basta, e quello che si sceglie passa per
   * «call_service». */
  "media_player/search_media",
  "frontend/get_user_data",
  "frontend/set_user_data",
  "frontend/get_translations",
  "frontend/get_themes",
  "frontend/get_icons",
  "lovelace/config",
  "lovelace/resources",
  "lovelace/dashboards/list",
  "calendar/event/create",
  "calendar/event/update",
  "calendar/event/delete",
  "conversation/process",
  "conversation/agent/info",
  "weather/subscribe_forecast",
  "todo/item/list",
  "todo/item/subscribe",
  "energy/get_prefs",
  "energy/info",
  "auth/sign_path",
]);

/* I comandi della plancia che, senza il ponte, faceva l'integrazione: sono
 * suoi, e se arrivano fin qui li riceve lei. */
const DELLA_PLANCIA = "dashboardmodern/";

/* Gli eventi che si possono ascoltare senza amministrare: quelli che Home
 * Assistant stessa lascia a un utente qualunque, piu' quello della chat della
 * plancia. Tutti gli altri — e ascoltare «tutto» — raccontano della casa piu'
 * di quello che una plancia deve sapere. */
const EVENTI_PER_TUTTI = new Set([
  "state_changed",
  "themes_updated",
  "component_loaded",
  "core_config_updated",
  "panels_updated",
  "entity_registry_updated",
  "device_registry_updated",
  "area_registry_updated",
  "floor_registry_updated",
  "label_registry_updated",
  "persistent_notifications_updated",
  "lovelace_updated",
  "service_registered",
  "service_removed",
  "shopping_list_updated",
  "recorder_5min_statistics_generated",
  "dashboardmodern_chat",
  "dashboardmodern_config",
]);

/* I servizi che chi non amministra puo' chiamare: un elenco di domini, non
 * un elenco di divieti.
 *
 * In Home Assistant un servizio «da amministratore» guarda chi lo chiama. Qui
 * chi lo chiama, per Home Assistant, e' sempre il Supervisor — cioe' un
 * amministratore — quindi quel controllo non scatta mai, e un elenco di
 * divieti sarebbe sempre un passo indietro rispetto ai domini che esistono.
 * Allora si dice cosa passa: i domini delle cose di casa — quelli che la
 * plancia e l'app chiamano, prendendo il dominio dall'entita' che toccano — e
 * per qualcuno solo i servizi che usano la casa e non la cambiano. `true`
 * vuol dire tutti i servizi del dominio (tranne i `reload`); un insieme vuol
 * dire solo quelli. */
const DOMINI_PER_TUTTI = new Map([
  ["light", true],
  ["switch", true],
  ["cover", true],
  ["climate", true],
  ["fan", true],
  ["lock", true],
  ["alarm_control_panel", true],
  ["media_player", true],
  ["vacuum", true],
  ["lawn_mower", true],
  ["valve", true],
  ["water_heater", true],
  ["humidifier", true],
  ["siren", true],
  ["button", true],
  ["input_boolean", true],
  ["input_number", true],
  ["input_select", true],
  ["input_text", true],
  ["input_datetime", true],
  ["input_button", true],
  ["number", true],
  ["select", true],
  ["text", true],
  ["date", true],
  ["time", true],
  ["datetime", true],
  ["scene", new Set(["turn_on"])],
  /* Gli script e le automazioni li ha scritti chi amministra: farli partire
   * e' usarli, riscriverli no. */
  ["script", true],
  ["automation", new Set(["trigger", "turn_on", "turn_off", "toggle"])],
  ["remote", true],
  /* Il telecomando di una TV LG (#132): webOS un'entita' `remote` non ce l'ha,
   * e i tasti li prende il televisore con `webostv.button` — la stessa cosa
   * che `remote.send_command` fa per le altre. `webostv.command` no: manda
   * alla TV qualunque richiesta del suo sistema, e quello e' per chi
   * amministra. */
  ["webostv", new Set(["button"])],
  /* La centrale Tecnoalarm (`integrazioni/tecnoalarm`): con una zona aperta
   * la centrale si rifiuta, e «inserisci lo stesso, escludendola» i servizi
   * di `alarm_control_panel` non lo sanno dire. Passa quel servizio solo: e'
   * un inserimento, come quelli dell'antifurto qui sopra. */
  ["tecnoalarm", new Set(["inserisci"])],
  /* Lo stesso servizio per le centrali delle altre marche
   * (`integrazioni/gdahome_antifurto`). */
  ["gdahome_antifurto", new Set(["inserisci"])],
  /* La friggitrice Philips da HACS (#71): tasti non ne pubblica, e si comanda
   * solo coi suoi servizi. Passano quelli della cottura — fermarla, farla
   * ripartire, darle un minuto o cinque gradi in piu', accenderla e spegnerla —
   * che sono i tasti che ha sul davanti. */
  [
    "philips_airfryer",
    new Set([
      "pause",
      "start_resume",
      "stop",
      "adjust_time",
      "adjust_temp",
      "start_cooking",
      "toggle_airspeed",
      "turn_on",
      "turn_off",
    ]),
  ],
  ["timer", true],
  ["counter", true],
  ["todo", true],
  ["calendar", new Set(["get_events", "create_event"])],
  ["weather", new Set(["get_forecasts", "get_forecast"])],
  ["notify", true],
  ["persistent_notification", new Set(["create", "dismiss", "dismiss_all"])],
  ["conversation", new Set(["process"])],
  /* Di una telecamera si usa il flusso; salvare un'istantanea o registrare
   * scrive file sul disco di Home Assistant, e quello no. */
  [
    "camera",
    new Set([
      "turn_on",
      "turn_off",
      "enable_motion_detection",
      "disable_motion_detection",
      "play_stream",
    ]),
  ],
  /* Di `homeassistant` resta quello che una tessera fa: accendere, spegnere,
   * invertire, ridomandare lo stato. */
  ["homeassistant", new Set(["turn_on", "turn_off", "toggle", "update_entity"])],
]);

/* ─── Le firme degli indirizzi ─────────────────────────────────────────── */

/* Quali indirizzi si possono firmare. Una firma vale come il segno che l'ha
 * fatta — quello del Supervisor — per un indirizzo solo: un indirizzo
 * qualunque firmato sarebbe una porta aperta su quella strada, per chiunque
 * abbia il link. Si firmano le telecamere, le immagini e il calendario, che
 * sono quello che la plancia chiede. */
const FIRMABILI = Object.freeze([
  "/api/camera_proxy/",
  "/api/camera_proxy_stream/",
  "/api/image_proxy/",
  "/api/image/serve/",
  "/api/media_player_proxy/",
  "/api/calendars/",
  "/api/webrtc/ws",
  "/api/tts_proxy/",
  "/api/hls/",
  "/media/",
]);

/* ─── Le domande ───────────────────────────────────────────────────────── */

const cominciaCon = (tipo, elenco) =>
  elenco.some((uno) => (uno.endsWith("/") ? tipo.startsWith(uno) : tipo === uno));

/* Un percorso senza trucchi: nessun `..`, nessuna barra rovescia, nessuna
 * barra o punto scritti in percentuale — sciogliendo le percentuali quante
 * volte servono, perche' chi le scrive due volte spera che se ne sciolga una
 * sola. `true` se va bene.
 *
 * Si guarda il percorso e non la domanda che viene dopo il `?`: li' una barra
 * in percentuale e' un valore come un altro — il nome di un flusso, una data —
 * e non cambia la strada. */
export function percorsoSenzaTrucchi(percorso) {
  if (typeof percorso !== "string" || !percorso.startsWith("/")) return false;
  if (/[\u0000-\u001f\u007f#]/.test(percorso)) return false;
  let adesso = percorso.split("?")[0];
  for (let giri = 0; giri < 5; giri += 1) {
    if (/%(?:2e|2f|5c)/i.test(adesso)) return false;
    if (adesso.includes("\\") || /(^|\/)\.\.?(\/|$)/.test(adesso)) return false;
    if (/[\u0000-\u001f\u007f]/.test(adesso)) return false;
    let sciolto;
    try {
      sciolto = decodeURIComponent(adesso);
    } catch (_errore) {
      return false;
    }
    if (sciolto === adesso) return true;
    adesso = sciolto;
  }
  return false;
}

/* Il servizio che si vuole chiamare: `null` se va bene, se no il perche'. */
export function servizioVietato(dominio, servizio, { amministra = false } = {}) {
  const suo = String(dominio || "")
    .trim()
    .toLowerCase();
  const quale = String(servizio || "")
    .trim()
    .toLowerCase();
  /* Senza dominio o servizio, Home Assistant risponde di no da se'; ma chi
   * non amministra non gli fa nemmeno la domanda. */
  if (!suo || !quale) return amministra ? null : "servizio non valido";
  if (DOMINI_MAI.has(suo)) return `i servizi di ${suo} non passano dal ponte`;
  if (SERVIZI_MAI.has(`${suo}.${quale}`)) return `${suo}.${quale} non passa dal ponte`;
  if (amministra) return null;
  const permessi = DOMINI_PER_TUTTI.get(suo);
  const passa =
    (permessi === true && quale !== "reload" && !quale.startsWith("reload_")) ||
    (permessi instanceof Set && permessi.has(quale));
  return passa ? null : `${suo}.${quale} e' per chi amministra la casa`;
}

/* ─── L'ospite ─────────────────────────────────────────────────────────────
 *
 * Un telefono entrato con l'invito di un ospite (`ospiti.js`) e' gia' intestato
 * a un utente che non amministra; sopra, l'invito tiene chiusi l'antifurto e
 * le serrature, a meno che li apra (`permessi`). Le telecamere le chiude il
 * filo (`senzaTelecamere`, `ponte.js`). */
const PORTE_DELL_OSPITE = Object.freeze({
  alarm_control_panel: ["antifurto", "l'antifurto"],
  /* L'inserimento della Tecnoalarm e' un inserimento: stessa porta. */
  tecnoalarm: ["antifurto", "l'antifurto"],
  gdahome_antifurto: ["antifurto", "l'antifurto"],
  lock: ["serrature", "le serrature"],
});

/** Se un servizio e' chiuso a questo ospite: il perche', o `null`. Senza
 * ospite non chiude niente. */
export function vietatoAllOspite(dominio, servizio, ospite) {
  if (!ospite || typeof ospite !== "object") return null;
  const suo = String(dominio || "")
    .trim()
    .toLowerCase();
  const porta = PORTE_DELL_OSPITE[suo];
  if (!porta) return null;
  return ospite.permessi?.[porta[0]] === true
    ? null
    : `${porta[1]} non e' fra quello che l'invito ti lascia usare`;
}

/**
 * Un messaggio per Home Assistant: passa?
 *
 * Torna `null` se passa, o il perche' di un no.
 *
 * @param {object} detto il messaggio, gia' letto
 * @param {{amministra: boolean}} chi `amministra` vale solo se e' `true`
 */
/* ─── Le telecamere delle plance riservate ─────────────────────────────── */

/* Una telecamera, o l'immagine di una telecamera: «Ultimo scatto Cancello» e'
 * un'entita' `image.*`, e mostra la stessa cosa che mostra la telecamera. */
const TELECAMERA = /\b(?:camera|image)\.[a-z0-9_]+/gi;

/* Le vie dove passano i fotogrammi: l'istantanea, il flusso MJPEG, l'immagine
 * di un'entita' `image.*`, e il WebRTC (che la telecamera la nomina dentro). */
const VIE_DELLE_TELECAMERE = Object.freeze([
  "/api/camera_proxy/",
  "/api/camera_proxy_stream/",
  "/api/image_proxy/",
]);

/** Se questo percorso porta i fotogrammi di una telecamera. */
export function eUnaViaDelleTelecamere(percorso) {
  const via = String(percorso || "")
    .split("?")[0]
    .toLowerCase();
  return VIE_DELLE_TELECAMERE.some((una) => via.startsWith(una));
}

/* Quanto vale al massimo una firma di una via delle telecamere: dieci minuti.
 *
 * Una firma di `auth/sign_path` e' un lasciapassare: chi ha l'indirizzo
 * firmato apre quella telecamera senza nessun altro segno, finche' la firma
 * vale. Chiesta da qui, la firma la fa Home Assistant col segno del ponte, non
 * con quello della persona: non si puo' legare a chi l'ha chiesta, e allora
 * almeno dura poco. La plancia ne chiedeva per quattro ore; un `<img>` la usa
 * nel momento in cui parte, e un flusso gia' partito non si interrompe quando
 * la firma scade. */
export const FIRMA_MASSIMA_S = 10 * 60;

/* Le telecamere che un messaggio nomina, se e' un messaggio che ne apre una:
 * il flusso, l'istantanea, la firma del suo indirizzo, un servizio delle
 * telecamere. Gli altri — l'elenco degli stati, gli abbonamenti — non si
 * guardano: chiuderli per una telecamera vorrebbe dire spegnere la plancia
 * intera. */
export function telecamereNominate(detto) {
  const tipo = typeof detto?.type === "string" ? detto.type : "";
  let dove = "";
  if (tipo.startsWith("camera/") || tipo === "camera_thumbnail") dove = JSON.stringify(detto);
  else if (tipo === "auth/sign_path") dove = typeof detto.path === "string" ? detto.path : "";
  else if (tipo === "call_service" && String(detto.domain || "") === "camera")
    dove = JSON.stringify(detto);
  /* E le telecamere viste come media (`media-source://camera/camera.x`):
   * `media_source/resolve_media` ne da' l'indirizzo HLS firmato, e lo stesso
   * indirizzo lo si puo' chiedere passando da un lettore
   * (`media_player/browse_media`, `media_player.play_media`). */
  for (const uno of indirizziDelleTelecamereMedia(detto)) dove += ` ${uno}`;
  return new Set((dove.match(TELECAMERA) || []).map((una) => una.toLowerCase()));
}

/* La cartella delle telecamere fra i media di Home Assistant: ogni telecamera
 * ci sta come `media-source://camera/<entita'>`. */
const MEDIA_DELLE_TELECAMERE = /^media-source:\/\/camera(?:[/?#]|$)/i;

/* Gli indirizzi `media-source://camera…` che un messaggio porta: da solo
 * (`media_source/*`, `media_player/browse_media`) o dentro i dati di un
 * servizio (`media_player.play_media`). */
function indirizziDelleTelecamereMedia(detto) {
  if (!detto || typeof detto !== "object") return [];
  const dati =
    detto.service_data && typeof detto.service_data === "object" ? detto.service_data : {};
  return [detto.media_content_id, dati.media_content_id].filter(
    (uno) => typeof uno === "string" && MEDIA_DELLE_TELECAMERE.test(uno.trim()),
  );
}

/* Se un messaggio apre la cartella delle telecamere senza nominarne una: la
 * radice `media-source://camera`, che le elenca tutte. */
function apreLaCartellaDelleTelecamere(detto) {
  return indirizziDelleTelecamereMedia(detto).some((uno) => !uno.match(TELECAMERA));
}

/* Se fra quelle nominate ce n'e' una chiusa a chi chiede. */
function apreUnaChiusa(nominate, chiuse) {
  if (!chiuse || !chiuse.size) return false;
  for (const una of nominate) if (chiuse.has(una)) return true;
  return false;
}

const LA_TELECAMERA_E_CHIUSA = "quella telecamera sta in una plancia che non e' tua";

export function perche(
  detto,
  { amministra = false, telecamereChiuse = null, senzaTelecamere = false, ospite = null } = {},
) {
  const admin = amministra === true;
  if (!detto || typeof detto !== "object" || Array.isArray(detto)) return "messaggio non valido";
  const tipo = typeof detto.type === "string" ? detto.type.trim() : "";
  if (!tipo) return "messaggio senza tipo";

  if (cominciaCon(tipo, MAI)) return `${tipo} non passa dal ponte`;
  /* I comandi del ponte non vanno mai a Home Assistant: se arrivano fin qui
   * nessuno li ha riconosciuti — per esempio perche' viaggiavano dentro un
   * elenco — e girarli vorrebbe dire saltare le regole di chi li fa. */
  if (tipo.startsWith("ponte/")) return `${tipo} non passa di qui`;
  if (tipo.startsWith("auth/") && !DI_AUTH_PASSA.has(tipo)) return `${tipo} non passa dal ponte`;

  if (tipo === "call_service") {
    const no =
      servizioVietato(detto.domain, detto.service, { amministra: admin }) ||
      vietatoAllOspite(detto.domain, detto.service, ospite);
    if (no) return no;
  }
  if (tipo === "auth/sign_path") {
    const via = typeof detto.path === "string" ? detto.path : "";
    if (!percorsoSenzaTrucchi(via) || !FIRMABILI.some((uno) => via.startsWith(uno)))
      return "questo indirizzo non si firma";
  }

  /* Un telefono che non si sa di chi sia — abbinato prima che i telefoni si
   * intestassero a un utente — non vede nessuna telecamera: «non si sa» non
   * e' un si' (la promessa 1 delle telecamere, `commissioni.js`). Vale prima
   * di «chi amministra», perche' quel telefono passa per uno che amministra. */
  if (
    senzaTelecamere &&
    (telecamereNominate(detto).size > 0 || apreLaCartellaDelleTelecamere(detto))
  )
    return "le telecamere si mostrano solo a chi e' entrato con un utente";

  if (admin) return null;

  /* Una telecamera messa solo in una plancia riservata a qualcun altro non si
   * apre a chi quella plancia non la vede (`commissioni.js`,
   * `telecamereChiuse`). Chi amministra non c'entra: in Home Assistant le
   * telecamere le vede comunque tutte. E chi ne ha di chiuse non sfoglia la
   * cartella delle telecamere fra i media: le elencherebbe tutte, chiuse
   * comprese. */
  if (apreUnaChiusa(telecamereNominate(detto), telecamereChiuse)) return LA_TELECAMERA_E_CHIUSA;
  if (telecamereChiuse?.size && apreLaCartellaDelleTelecamere(detto)) return LA_TELECAMERA_E_CHIUSA;

  /* I comandi della plancia li fa il ponte (`commissioni.js`), con le sue
   * regole su chi puo' cosa. Uno che arriva fin qui non l'ha preso lui, e a
   * Home Assistant — dove un'integrazione lo eseguirebbe come se l'avesse
   * chiesto il Supervisor — non va. */
  if (tipo.startsWith(DELLA_PLANCIA)) return `${tipo} e' per chi amministra la casa`;
  if (!PER_TUTTI.has(tipo)) return `${tipo} e' per chi amministra la casa`;
  if (tipo === "subscribe_events" && !EVENTI_PER_TUTTI.has(String(detto.event_type || "")))
    return "quell'evento e' per chi amministra la casa";
  return null;
}

/* La risposta di un no, nella forma di Home Assistant. */
export function unNo(id, messaggio) {
  return {
    id: id ?? null,
    type: "result",
    success: false,
    error: { code: "unauthorized", message: String(messaggio || "non permesso") },
  };
}

/**
 * Un testo arrivato dal client, passato alla dogana.
 *
 * Torna `{passa, rifiuti, risposte}`: `passa` e' l'elenco dei testi da girare
 * a Home Assistant (vuoto se non passa niente), `rifiuti` i no da rimandare a
 * chi ha chiesto, `risposte` i si' che il ponte da' da se' (le firme delle
 * telecamere chieste dal telefono, con `firmaIlPonte`). Home Assistant accetta anche piu' messaggi in un elenco
 * solo: si guardano uno per uno, e passano da soli quelli buoni.
 *
 * Un `auth` si lascia cadere senza risposta: il filo e' gia' autenticato, e
 * rispondergli «no» chiuderebbe una pagina che va bene.
 *
 * @param {string} testo
 * @param {{amministra: boolean}} chi
 */
export function passaLaDogana(
  testo,
  {
    amministra = false,
    telecamereChiuse = null,
    firmaIlPonte = false,
    senzaTelecamere = false,
    ospite = null,
  } = {},
) {
  let letto;
  try {
    letto = JSON.parse(testo);
  } catch (_errore) {
    return { passa: [], rifiuti: [], risposte: [] };
  }
  const elenco = Array.isArray(letto) ? letto : [letto];
  const passa = [];
  const rifiuti = [];
  const risposte = [];
  for (const uno of elenco) {
    if (uno && typeof uno === "object" && uno.type === "auth") continue;
    /* In un elenco un comando della plancia o del ponte non e' passato dal
     * ponte, che li riconosce uno per uno: non va a Home Assistant per
     * nessuno. */
    const tipo = typeof uno?.type === "string" ? uno.type : "";
    const no =
      Array.isArray(letto) && (tipo.startsWith(DELLA_PLANCIA) || tipo.startsWith("ponte/"))
        ? `${tipo} non passa dentro un elenco`
        : perche(uno, { amministra, telecamereChiuse, senzaTelecamere, ospite });
    if (no) {
      const id = uno && typeof uno === "object" ? (uno.id ?? null) : null;
      rifiuti.push(unNo(id, no));
      continue;
    }
    /* La firma di una via delle telecamere (`FIRMA_MASSIMA_S`). */
    if (tipo === "auth/sign_path" && eUnaViaDelleTelecamere(uno.path)) {
      /* Dal telefono la firma non serve, e non si fa: nell'app ogni
       * fotogramma passa dal servitore (che vuole la sua chiave) e da
       * `ponte/http` (che a ogni domanda riguarda chi chiede e quali
       * telecamere vede). Un indirizzo firmato da Home Assistant col segno del
       * ponte sarebbe un lasciapassare che vale anche senza il ponte, e che
       * con la persona non ha niente a che fare. Si risponde col percorso
       * com'e': senza firma non apre niente, da nessuna parte. */
      if (firmaIlPonte) {
        risposte.push({
          id: uno.id ?? null,
          type: "result",
          success: true,
          result: { path: uno.path },
        });
        continue;
      }
      /* Dentro Home Assistant la firma serve — il browser chiede la foto a
       * Home Assistant da se' — ma dura poco. */
      const quanto = Number(uno.expires);
      if (!(quanto > 0 && quanto <= FIRMA_MASSIMA_S)) {
        passa.push(JSON.stringify({ ...uno, expires: FIRMA_MASSIMA_S }));
        continue;
      }
    }
    passa.push(Array.isArray(letto) ? JSON.stringify(uno) : testo);
  }
  return { passa, rifiuti, risposte };
}

/* ─── La strada REST ───────────────────────────────────────────────────── */

/* Le vie REST di Home Assistant che non passano per nessuno. */
const VIE_MAI = Object.freeze([
  "/api/hassio",
  "/api/supervisor",
  "/api/auth",
  "/api/config/auth",
  "/api/backup",
  "/api/websocket",
]);

/* Quelle che si leggono e basta, anche per chi amministra: scriverci vuol
 * dire mettere in casa qualcosa che poi gira da solo con i poteri di Home
 * Assistant (vedi la regola 1 in cima). Un'automazione, uno script o una
 * scena si scrivono qui, con `POST` o `DELETE`; un'integrazione si aggiunge o
 * si riconfigura con i giri di domande dei `flow`. */
const VIE_DA_NON_SCRIVERE = Object.freeze([
  "/api/config/automation",
  "/api/config/script",
  "/api/config/scene",
  "/api/config/config_entries/flow",
  "/api/config/config_entries/options/flow",
  "/api/config/config_entries/subentries/flow",
]);

/* Quelle da amministratore, per chi non lo e'.
 *
 * Le ultime tre sono viste che Home Assistant tiene per chi amministra e che
 * si leggono con un GET: il dump della rete Z-Wave (`zwave_js/dump`), l'account
 * di Nabu Casa e il suo accesso remoto (`cloud/…`), le proprieta' dei
 * dispositivi Insteon. Col segno del Supervisor Home Assistant le darebbe a
 * chiunque passi di qui, e una lettura e' tutto quello che serve per portarsi
 * via la mappa della rete o l'indirizzo remoto della casa. La plancia e l'app
 * non le chiedono. */
const VIE_DI_CHI_AMMINISTRA = Object.freeze([
  "/api/config/",
  "/api/error_log",
  "/api/template",
  "/api/diagnostics",
  "/api/logbook",
  "/api/events",
  "/api/states",
  "/api/zwave_js",
  "/api/cloud",
  "/api/insteon",
]);

const ICONA_DI_UN_ADDON = /^\/api\/hassio\/addons\/[A-Za-z0-9_-]+\/(?:icon|logo)$/;

/* Le vie che si possono **scrivere** anche senza amministrare. */
const SCRIVIBILI_PER_TUTTI = Object.freeze(["/api/image/upload"]);

const sottoLaVia = (percorso, via) =>
  percorso === via || percorso.startsWith(`${via}/`) || percorso.startsWith(`${via}?`);

/**
 * Una richiesta REST verso Home Assistant, col segno del Supervisor: passa?
 *
 * Torna `null` se passa, o il perche' di un no. Il percorso e' quello dopo
 * l'indirizzo di Home Assistant, e comincia per `/api/`.
 */
export function perLaVia({
  metodo = "GET",
  percorso = "",
  amministra = false,
  telecamereChiuse = null,
  ospite = null,
} = {}) {
  const admin = amministra === true;
  if (!percorsoSenzaTrucchi(percorso)) return "percorso non valido";
  const grezza = percorso.split("?")[0];
  /* Nessuna percentuale e nessuna barra doppia nel percorso di una via REST.
   * Home Assistant le scioglie prima di decidere dove andare, e allora i
   * controlli qui sotto — fatti sulle lettere — guarderebbero una strada e la
   * richiesta ne farebbe un'altra. L'app e la plancia queste vie le chiedono
   * gia' sciolte; la parte dopo il `?` resta com'e'. */
  if (grezza.includes("%") || grezza.includes("//")) return "percorso non valido";
  const via = grezza.replace(/\/+$/, "").toLowerCase() || "/";
  const verbo = String(metodo || "GET").toUpperCase();
  /* L'icona di un add-on e' l'unica cosa del Supervisor che passa: e' un
   * disegno, Home Assistant la mostra a chiunque sia entrato, e la chiede
   * l'elenco degli aggiornamenti. */
  if (verbo === "GET" && ICONA_DI_UN_ADDON.test(via)) return null;
  /* Qui basta che cominci cosi': `/api/hassio_ingress/…` e' Supervisor
   * quanto `/api/hassio/…`. */
  if (VIE_MAI.some((una) => via.startsWith(una))) return `${via} non passa dal ponte`;
  const servizio = /^\/api\/services\/([^/]+)\/([^/]+)$/.exec(via);
  if (servizio) {
    const no =
      servizioVietato(servizio[1], servizio[2], { amministra: admin }) ||
      vietatoAllOspite(servizio[1], servizio[2], ospite);
    if (no) return no;
  }
  if (verbo !== "GET" && VIE_DA_NON_SCRIVERE.some((una) => sottoLaVia(via, una)))
    return `${verbo} ${via} non passa dal ponte`;
  if (admin) return null;
  const dellaTelecamera =
    /^\/api\/camera_proxy(?:_stream)?\/(camera\.[a-z0-9_]+)/.exec(via) ||
    /^\/api\/image_proxy\/(image\.[a-z0-9_]+)/.exec(via);
  if (dellaTelecamera && apreUnaChiusa(new Set([dellaTelecamera[1]]), telecamereChiuse))
    return LA_TELECAMERA_E_CHIUSA;
  /* Il flusso HLS non dice di quale telecamera e': nel percorso c'e' solo il
   * gettone del flusso. A chi ha telecamere chiuse non si puo' dire quale
   * gli si apre, e allora non gli si apre nessuno: le sue le vede col WebRTC
   * e con le istantanee, che la telecamera la nominano. */
  if (telecamereChiuse?.size && sottoLaVia(via, "/api/hls")) return LA_TELECAMERA_E_CHIUSA;
  /* `GET /api/states` e `/api/config` da soli sono letture che un utente
   * qualunque fa; scriverli, o entrare sotto `/api/config/`, no. */
  if (verbo === "GET" && (via === "/api/states" || via.startsWith("/api/states/"))) return null;
  if (VIE_DI_CHI_AMMINISTRA.some((una) => sottoLaVia(via, una) || via.startsWith(una)))
    return `${via} e' per chi amministra la casa`;
  if (verbo === "GET") return null;
  if (servizio) return null;
  if (SCRIVIBILI_PER_TUTTI.some((una) => sottoLaVia(via, una))) return null;
  return `${verbo} ${via} e' per chi amministra la casa`;
}

/* ─── I gettoni delle telecamere, nelle risposte ─────────────────────────
 *
 * La dogana guarda le domande; ma lo stato di una telecamera porta con se'
 * il suo gettone (`attributes.access_token`, e `entity_picture` con
 * `?token=`), e con quel gettone Home Assistant apre `camera_proxy` a
 * chiunque, senza altro. Cosi' chi non poteva chiedere la telecamera se la
 * trovava lo stesso dentro `get_states` o in un evento. Qui, per chi una
 * telecamera non la deve vedere, quei gettoni escono dalle risposte prima di
 * arrivare: in `get_states`, negli eventi `state_changed` e nella forma corta
 * di `subscribe_entities` (`a`, `c`). Il resto dello stato resta: si vede che
 * la telecamera c'e', non cosa guarda. */
const UNA_TELECAMERA = /^(camera|image)\.[A-Za-z0-9_]+$/;
const UN_ENTITA = /^[a-z_]+\.[A-Za-z0-9_]+$/;

function togliIGettoni(nodo, entita, chiusa) {
  if (Array.isArray(nodo)) {
    let tolto = false;
    for (const uno of nodo) if (togliIGettoni(uno, entita, chiusa)) tolto = true;
    return tolto;
  }
  if (!nodo || typeof nodo !== "object") return false;
  const qui = typeof nodo.entity_id === "string" ? nodo.entity_id : entita;
  const daChiudere = chiusa(qui);
  let tolto = false;
  for (const [chiave, valore] of Object.entries(nodo)) {
    if (daChiudere && chiave === "access_token") {
      delete nodo[chiave];
      tolto = true;
    } else if (daChiudere && chiave === "entity_picture" && typeof valore === "string") {
      const pulita = valore.replace(/([?&])token=[^&#]*&?/g, "$1").replace(/[?&]$/, "");
      if (pulita !== valore) {
        nodo[chiave] = pulita;
        tolto = true;
      }
    } else if (valore && typeof valore === "object") {
      if (togliIGettoni(valore, UN_ENTITA.test(chiave) ? chiave : qui, chiusa)) tolto = true;
    }
  }
  return tolto;
}

/**
 * Il messaggio di Home Assistant senza i gettoni delle telecamere chiuse a chi
 * lo riceve. `chiuse` e' l'insieme delle telecamere che non vede (anche
 * `TUTTE_CHIUSE`, che dice di si' a tutte); vuoto o assente: il messaggio
 * passa com'e'. Un messaggio senza gettoni non si apre nemmeno.
 */
export function senzaIGettoniDelleTelecamere(testo, chiuse) {
  if (!chiuse || !chiuse.size || typeof testo !== "string") return testo;
  if (!testo.includes("access_token") && !testo.includes("token=")) return testo;
  let detto;
  try {
    detto = JSON.parse(testo);
  } catch (_errore) {
    return testo;
  }
  const chiusa = (entita) =>
    typeof entita === "string"
      ? UNA_TELECAMERA.test(entita) && chiuse.has(entita)
      : chiuse.size === Infinity;
  return togliIGettoni(detto, undefined, chiusa) ? JSON.stringify(detto) : testo;
}
