# Cosa cambia nell'app GdAHome

Le novità dell'app sul telefono (e del navigatore GdANav che ha dentro),
versione per versione. Da qui le prendono le release `app-v…` su GitHub.

**Dalla 1.19.19 l'app ha numero e note suoi**: l'add-on per Home Assistant ha
i suoi in `ponte/CHANGELOG.md`, ed è quello che Home Assistant fa vedere. Un
rilascio dell'app non fa comparire un aggiornamento dell'add-on, e al
contrario.

## 2.0.10

- **L'app ferma sul logo riparte da sola (Android).** «Resta bloccato così,
  devo forzare e riparte.» Capitava di aprirla e restare sul marchio, senza
  la plancia e senza un errore, finché non la si chiudeva a forza. Adesso, se
  dopo pochi secondi non si è vista, l'app si chiude e si riapre da sé: quello
  che si faceva a mano. Se ne accorge anche quando è tutta l'app a non
  rispondere, e non lo fa due volte di fila in due minuti. In macchina, col
  navigatore sullo schermo dell'auto, il viaggio non si interrompe.

- **«Segnala un problema» dice cos'è successo all'avvio.** Se l'app ha dovuto
  ricominciare, la segnalazione porta il perché: serve a trovare la causa.

## 2.0.9

- **Correzioni.** Un PDF chiesto da una pagina dentro l'app si scarica
  direttamente sul telefono, e «Stampa» apre la stampa del telefono: dentro
  l'app il tocco andava a vuoto.

## 2.0.8

- **«La casa non ha risposto» non resta più ferma.** Se la plancia non
  arrivava in tempo — tornando sull'app dalla tasca, con la rete appena
  ripresa — restava quella pagina, senza un tasto, e per uscirne bisognava
  fare l'arresto forzato dell'app. Ora la pagina riprova da sola dopo pochi
  secondi, si ricarica appena il collegamento con la casa torna, e ha il
  suo tasto «Riprova».
- **Correzioni.** Un collegamento che esce dall'app si apre nel browser una
  volta sola, non due.

## 2.0.7

- **GdANav in Android Auto: il cartello delle aree a filo della scheda del
  viaggio.** Sullo schermo dell'auto il cartello verde stava sopra la
  scheda coi dati del viaggio, ma più stretto, spostato a destra e
  staccato. Ora è largo come lei, dallo stesso bordo allo stesso bordo, e
  le sta appoggiato sopra.

## 2.0.6

- **GdANav: i cartelli verdi delle aree di servizio.** In guida le prossime
  due aree di servizio hanno il loro cartello, come in autostrada: i
  servizi che ci sono (ricarica, parcheggio, carburante con GPL e metano,
  ristorante, bar, bagni, market), il nome e quanti chilometri mancano.
  Toccandoli si apre l'elenco di tutte quelle rimaste lungo il percorso.
- **GdANav: le statistiche di viaggio.** Una pagina con la strada fatta e
  quella che resta, il tempo in viaggio, la velocità media e la massima, il
  consumo e i costi fin qui: pedaggio, energia alla partenza e ricariche,
  una per una.
- **GdANav: tutto questo anche in Android Auto.** Sullo schermo dell'auto i
  cartelli stanno in basso a sinistra, sopra la scheda coi dati del
  viaggio; toccandoli si apre l'elenco delle aree, e un tasto accanto al
  tachimetro apre le statistiche. Le stesse due pagine si aprono anche da
  «Percorsi».

## 2.0.5

- **GdANav: la sosta dice a quanti km è.** Nella scheda del percorso e in
  guida la sosta per la ricarica ha i chilometri che mancano, ben visibili.
  In Android Auto la riga del viaggio si legge: «pedaggio» al posto di un
  «Con» rimasto a metà, e «⚡ area a 40 km» al posto del solo lampo.
- **GdANav: «Cambia sosta».** La sosta proposta si può cambiare scegliendo
  fra le aree di servizio lungo il percorso, dal telefono e dallo schermo
  dell'auto.
- **GdANav: fermandosi, il viaggio resta.** Spenta l'auto a un'area di
  servizio, alla ripartenza il percorso e il pedaggio ci sono ancora. La
  ricarica fatta lì si riconosce anche se non era la sosta in programma, e
  la spesa si scrive anche dallo schermo dell'auto, per il conto del
  viaggio.
- **GdANav: la strada non sparisce senza rete.** In galleria o senza
  copertura la strada in 3D finiva e restava solo la linea del percorso.
  Adesso la mappa si scarica più avanti lungo il percorso, e dove manca
  comunque c'è una striscia d'asfalto sotto la linea.

## 2.0.4

- **GdANav: i dati dell'auto tornano ad aggiornarsi.** Dopo aver messo il
  telefono in tasca, o uscendo di casa, la batteria e l'autonomia nel
  navigatore restavano quelle dell'ultima lettura: l'app non si
  riabbonava ai sensori dell'auto quando la casa rispondeva che la plancia
  non era cambiata. Adesso arrivano di nuovo in tempo reale, anche in
  Android Auto; lo stesso vale per le persone di casa sulla mappa.

## 2.0.3

- **Widget: le luci dicono se sono accese.** I tasti scelti in «Widget sul
  telefono» mostravano sempre la luce spenta, anche accesa: adesso il widget
  di iPhone e di Android ha lo stato vero di ogni tasto, come quelli scelti
  da solo.

## 2.0.2

- **GdANav in Android Auto: l'arrivo si chiude e si riparte.** Arrivati, il
  riepilogo dell'arrivo restava sullo schermo dell'auto e un nuovo indirizzo
  non si calcolava più: adesso il riepilogo si chiude e il nuovo viaggio
  parte, anche cercato dall'auto.
- **GdANav in auto: niente linea verde nel vuoto dopo l'arrivo.** La mappa in
  3D teneva disegnato il percorso finito, staccato da dove sta l'auto; adesso
  all'arrivo se ne va. Sul telefono resta come prima.

## 2.0.1

- **Ognuno vede la sua parte.** Il menu dell'app segue chi sei e la plancia
  che hai aperto. Console, Cruscotto, Gestione, Zigbee e Aggiornamenti li vede
  solo chi amministra, anche quando portano il lucchetto Premium. La
  Configurazione la vede solo chi può configurare quella plancia. Salute e
  Automazioni spariscono se nella tua plancia quella sezione è spenta.
- **GdANav per tutti, l'auto solo con la sua plancia.** La tessera del
  navigatore resta nel menu di chiunque. L'auto, con batteria e autonomia,
  compare solo se la tua plancia ha la sezione Auto, e lo stesso vale per la
  mappa e per Android Auto.
- **Le notifiche seguono la plancia.** Il telefono dice alla casa quale
  plancia ha aperto: a chi ha solo la plancia delle telecamere non arriva
  «elettrodomestico finito», l'antifurto e il campanello sì. Fumo, gas e
  acqua arrivano sempre. Nella pagina Notifiche ci sono solo le voci della
  tua plancia. Serve l'add-on 2.0.1.
- **Android Auto è di Premium, sempre.** Senza una casa collegata, o con una
  casa Base, il navigatore in auto mostra la pagina Premium invece della
  mappa. Prima, tolta la casa, l'auto si ricordava l'ultimo Premium e
  guidava lo stesso. GdANav sul telefono resta com'è.
- **La plancia piena anche sul telefono appena associato.** L'app scaricava
  da sola la configurazione intera della casa (foto comprese) per sapere se
  c'era l'auto, e a ogni cambiamento del collegamento ne partiva un'altra
  copia in parallelo: il filo si intasava e la configurazione della plancia
  non arrivava. Adesso una lettura alla volta, e dopo la prima la casa
  risponde «uguale» in pochi byte.
- **Il telefono appena associato vede la sua plancia.** Anche da fuori casa,
  dove la configurazione arriva più lenta: prima si apriva la plancia vuota.
  Serve l'add-on 2.0.2.
- **GdANav in auto: la freccia non resta indietro in coda.** A passo d'uomo
  il GPS del telefono ripete lo stesso punto, e la freccia restava alla
  svolta mentre l'auto era già oltre. Adesso, quando l'auto dice la sua
  velocità, la freccia avanza coi metri fatti secondo il tachimetro.
- **GdANav in auto: la vista «Corsie» da più lontano.** Parte da circa 160
  metri di strada in larghezza, uguale su ogni schermo, e si avvicina di più
  arrivando a uno svincolo.
- **GdANav in auto: le strade fra cui scegliere, anche in guida.** A lato,
  accanto allo zoom, un tasto apre l'elenco da dove sei: più rapida, più
  breve, risparmia energia. Se non ci sono alternative ricalcola quella in
  uso. Segnala resta fra i tasti; con la casa in alto l'audio si cambia dal
  Menu.
- **GdANav in auto: la ricerca non cancella quello che scrivi.** Mentre
  cercava, lo schermo toglieva la tastiera e il testo.
- **GdANav: il primo percorso si calcola prima.** Con l'auto elettrica il
  calcolo aspettava lo stato delle colonnine di tutta Italia e una posizione
  nuova dal GPS: adesso al più tre secondi, e vale la posizione che c'è già.
- **GdANav in auto: da fermi il telefono lavora meno.** Al semaforo e in
  coda la mappa in 3D si ridisegnava di continuo come in marcia.
- **GdANav in auto: la mappa in 3D chiede meno al telefono anche in
  marcia.** Le righe e le frecce a terra si disegnano solo entro 600 metri
  dall'auto: più in là erano più sottili di un punto dello schermo. È circa
  un quarto del disegno in meno a ogni fotogramma, e a schermo non cambia.
- **GdANav in auto: «Il calore in guida» nella diagnosi.** Nella scheda
  Android Auto del telefono si legge quanto ha scaldato il telefono
  nell'ultimo viaggio e quanti fotogrammi ha disegnato davvero la mappa.
- **GdANav: l'auto segue la plancia.** Scelta una plancia senza la sezione
  Auto, l'auto se ne va anche dal navigatore: prima restavano la scheda, la
  batteria e il profilo dell'ultima plancia. Tornando su una plancia con
  l'auto, torna. Un'auto scelta a mano nel navigatore non si tocca.
- **GdANav: luoghi e ultime ricerche per plancia.** Casa, Lavoro, i preferiti
  e le ultime ricerche non sono più comuni: ogni plancia di ogni casa ha i
  suoi, sul telefono e in auto. Quelli salvati finora restano alla plancia
  aperta al primo avvio dopo l'aggiornamento; le altre partono vuote.

## 2.0.0

- **Antifurto, una pagina sua.** Lo stato di ogni centrale (spento,
  inserito, in passaggio, scattato) coi tasti per inserirla nei modi che sa
  fare o disinserirla, sempre dietro il volto o l'impronta, e col codice
  quando la centrale lo chiede. Sotto, l'ultima volta che la casa ha fatto
  qualcosa da sola. Ci si arriva anche dalla piastrella delle impostazioni
  rapide di Android, tenendo premuta l'icona, e su iPhone da Siri e dai
  Comandi rapidi (anche nel Centro di Controllo).
- **«Stai entrando: disinserisci».** Quando la centrale comincia a contare
  il tempo d'ingresso arriva una notifica col tempo che resta, e
  «Disinserisci» si preme dopo il volto o l'impronta. È spenta di serie: si
  accende nelle notifiche.
- **«Chiama», se scatta l'antifurto.** Nelle notifiche si può scrivere un
  numero (la vigilanza, un vicino): nella notifica dell'antifurto scattato
  compare «Chiama», e il telefono apre il compositore con quel numero. Vale
  solo per quel telefono.
- **Persone e permessi.** Chi amministra vede i telefoni della casa divisi
  per ruolo (amministratori, famiglia, ospiti), può staccarne uno e invitare
  un ospite: per quanto tempo (da 4 ore a 7 giorni) e se apre antifurto,
  serrature e telecamere. Alla fine c'è il QR da inquadrare sotto il Wi-Fi di
  casa, che scade da solo. Con GdAHome Base i telefoni sono 2 in tutto,
  ospiti compresi; con Premium non c'è limite.
- **Backup e trasloco.** Una voce nuova per chi amministra: l'add-on prepara
  una valigia chiusa con una parola (plance, automazioni, quello che ha
  imparato della casa, viaggi, storici di energia e clima, foto delle
  stanze), il telefono la tiene e la riapre qui o su una casa nuova. Le
  chiavi non ci vanno mai.
- **Il widget «La casa»**, su Android e su iPhone (iOS 17): il nome della
  casa, chi c'è, e quattro tasti (i primi due nel piccolo di iPhone). I tasti
  si scelgono nel menu laterale, in **«Widget del telefono»** accanto a
  «Impostazioni app», con nome, icona e conferma, fra le azioni rapide della
  plancia e le cose di casa: sono un elenco suo, e i comandi rapidi
  dell'auto restano dell'auto e dell'orologio. Le serrature chiedono
  conferma. Su iPhone, mentre il navigatore guida, il viaggio sta sulla
  schermata bloccata e nella Dynamic Island.
- **Arrivo a casa col navigatore.** Nei Modi della casa, sotto «Rientro»,
  «Anche quando arrivi col navigatore» (spenta di serie): da 5 a 30 minuti
  prima dell'arrivo la casa fa il rientro (clima, tapparelle, scene), se non
  c'è già qualcuno. Il cancello resta un tasto, l'antifurto non si tocca.
- **Pagine coerenti.** Tutte le pagine dell'app hanno la stessa testata, le
  stesse righe e gli stessi interruttori, comprese Antifurto, Diagnostica,
  Assistenza, Le tue case, Segnalazioni e Impostazioni.
- **Navigatore, la scena 3D.** Arrivando a una svolta la mappa si avvicina
  con più calma, e fra un viadotto e il ponte che viene dopo la strada resta
  in quota invece di scendere a scalino. Nella vista «Corsie» niente più
  parapetti e muri di traverso sulla carreggiata delle sopraelevate, e
  verso un sottopasso i palazzi davanti alla telecamera si fanno trasparenti:
  lo schermo non diventa più tutto bianco.
- **Android 15.** Le barre del telefono senza le chiamate che Android 15
  segnala come vecchie.

## 1.19.48

- **Navigatore su Android Auto, schede sul margine sinistro.** In guida, coi
  tasti nascosti, le indicazioni e le info del viaggio restano attaccate al
  margine sinistro: a lato resta il tasto «+», e Android Auto non sposta più
  le schede accanto alla colonna del Menu.
- **Navigatore, la freccia dove sta l'auto.** A macchina ferma la freccia non
  corre più da sola: una velocità letta minuti prima da Home Assistant o da
  GdAHome non torna più «fresca», col cruscotto a zero la posizione non
  avanza, e il GPS fermo non fa più muovere la freccia né la scena 3D.
- **Navigatore, la prossima area di servizio nelle info del viaggio**, sul
  telefono e su Android Auto, secondo l'auto: le colonnine all'elettrica, il
  suo carburante alla termica (GPL e metano solo dove ci sono), tutti e due
  alla plug-in.
- **Navigatore, info del viaggio senza meteo**, sul telefono, su Android Auto
  e su CarPlay.
- **GdAHome Muro, «Impostazioni pannello».** Tutte le impostazioni del
  pannello in una voce sola del menu, al posto di Wi-Fi, Schermo e Suono:
  la rete, la luminosità, il volume, la data, l'ora e il fuso come li sa il
  pannello, ognuno col suo tasto verso la pagina di Android («Cambia rete»,
  «Cambia data, ora e fuso»…); sotto le altre impostazioni di Android
  (rete e Internet, lingua, tastiera, app, memoria, info dispositivo…).
  Uscito per una pagina di Android, dopo 5 minuti GdAHome torna davanti da
  sola.

## 1.19.47

- **GdAHome Muro, l'accensione del pannello.** Appena acceso, mentre la rete
  arriva, il pannello resta sul logo GdAHome con l'anello invece di passare
  alla schermata bianca «Riconnessione…» del telefono; le barre di Android
  sono nascoste da subito.

## 1.19.46

- **Navigatore, l'auto plug-in.** In «La tua auto» c'è il tipo
  «Plug-in (si ricarica alla presa)»: intorno a te si vedono i
  distributori del tuo carburante e anche le colonnine con la presa
  Tipo 2. In Android Auto e CarPlay c'è «Distributori e colonnine».

## 1.19.45

- **Navigatore 3D, le strade una sopra l'altra.** Una galleria che passa
  sotto un'altra strada scende in trincea invece di bucarla; le strade
  sotto un viadotto basso scendono quanto serve per passarci sotto.
- **Navigatore 3D, incroci e bivi puliti.** Gli incroci restano alla
  stessa altezza invece di appiattirsi a metà, e i bivi subito prima di
  un ponte non lasciano più punte o scalini fra le due strade.
- **Navigatore 3D, case e binari al loro posto.** Le case non finiscono
  più sopra la strada, e i binari non escono più a punta dai ponti.

## 1.19.44

- **Navigatore, i lavori in corso sul percorso.** I tratti con lavori in
  corso davanti (anche in autostrada, anche quando il traffico scorre) si
  vedono nel riquadro in alto e la voce li dice: «Lavori in corso tra…».
  Si spengono con l'interruttore «Lavori in corso» degli avvisi.
- **Navigatore, la freccia senza fermate né strappi.** La freccia frena e
  riparte con dolcezza, si ferma solo quando l'auto è ferma e non va più
  avanti di dove l'auto si fermerà.
- **Vista «Corsie» più fluida.** Sotto carico scende prima la risoluzione
  e poi i fotogrammi, e la strada si ricalcola meno spesso.
- **Sotto un ponte si vede dove sei.** Il ponte sopra l'auto diventa
  trasparente anche nella vista di sempre: auto e percorso restano visibili.
- **Android Auto, la scena 3D torna intera.** Tornando da un'altra app la
  scena 3D ridisegna strade e palazzi, non solo il percorso; la scheda del
  viaggio torna sul margine.
- **Pannello a muro, «Apri il software del produttore».** Nel menu del
  pannello, Informazioni: apre l'app di chi ha fatto il pannello (sullo
  Shelly Wall Display quella di Shelly), da cui si riaccende l'ADB di rete
  quando l'add-on non arriva più al pannello. Spiega prima come fare.
- **Pannello a muro, si torna sempre indietro.** Uscendo da GdAHome verso
  le schermate di Android (le reti Wi-Fi, il software del produttore), fra
  tre minuti GdAHome torna davanti da sola: sui pannelli senza tasti né
  freccia non si resta più bloccati.

## 1.19.43

- **Android Auto, tornando da un'altra app la mappa riparte subito.**
  Passando a un'altra app (musica, telefono) la mappa resta pronta per
  cinque minuti invece di essere smontata: tornando non si ridisegnano più
  da capo strade e palazzi.
- **Android Auto, il lettore musicale più piccolo.** A schermo intero il
  lettore aperto è una striscia bassa in alto a destra, con copertina,
  titolo, artista, ⏯ e ⏭: alto meno della metà di prima, lascia libero il
  percorso. Toccando la copertina si richiude nella pillola.

## 1.19.42

- **Android, niente più errore della cassaforte a ogni avvio.** L'app
  cercava ogni volta le chiavi nel formato vecchio, non le trovava e
  ripiegava da sola: adesso, se sono già tutte nel formato nuovo, lo
  segna e non ci riprova. Sul pannello a muro l'avvio è un po' più
  leggero.

## 1.19.41

- **Android Auto, in navigazione i tasti a sinistra si tolgono.** Sulla
  mappa restano libere le indicazioni stradali: rimane il solo Menu, e gli
  altri tasti tornano per qualche secondo toccando la mappa (o quando parte
  la guida, o tornando dal Menu). Sulle auto con la sola manopola tutto
  come prima.

## 1.19.40

- **GdAHome Muro, niente scheda Novità.** Sui pannelli a muro la scheda
  delle novità dopo l'aggiornamento non compare più: restava sopra la
  plancia finché qualcuno non passava a chiuderla. Sul telefono resta.

## 1.19.39

- **L'app non resta più ferma sul logo.** Se all'avvio qualcosa non
  risponde, dopo pochi secondi l'app parte lo stesso, e quello che è
  successo resta scritto nel diario dell'avvio.
- **Pannello a muro, i tocchi più pronti.** I messaggi che arrivano dalla
  casa si aprono fuori dal filo che risponde ai tocchi.
- **Navigatore, le uscite in autostrada.** Nella vista «Corsie» niente
  barriere nel triangolo fra la carreggiata e la rampa d'uscita, e il
  percorso sta su una corsia sola.

## 1.19.38

- **Navigatore, i palazzi non stanno più sulla strada.** Nella scena 3D
  le facciate seguono il bordo della strada, anche in curva e nella vista
  «Corsie»; un palazzo che la strada attraversa non si disegna più.

## 1.19.37

- **Navigatore, in autostrada lo spartitraffico e il guardrail.** Nella vista
  «Corsie» fra le due carreggiate c'è la barriera di cemento e sul bordo il
  guardrail, che si interrompono a svincoli, aree di servizio e caselli.
- **Navigatore, la carreggiata giusta e niente scalino.** Fra un'entrata e
  un'uscita vicine non compare più una corsia che non c'è, e il percorso non
  fa più lo zig-zag; il cambio di corsia è una curva morbida.

## 1.19.36

- **Navigatore, le aree di servizio.** L'archivio era vuoto: ora ci sono le
  aree di servizio e di sosta delle autostrade italiane e dei Paesi vicini,
  con cosa offrono (carburanti, ricarica, bar, ristorante, bagni).
- **Navigatore, i Tutor e gli autovelox aggiornati.** Più tratte Tutor, con i
  semafori e le postazioni; niente più autovelox contati due volte vicino ai
  confini.
- **Navigatore, più colonnine di ricarica.** L'archivio delle colonnine è
  aggiornato, in Italia e nei Paesi vicini.

## 1.19.35

- **Navigatore, il traffico si aggiorna durante il viaggio.** Prima le code
  erano quelle del momento in cui si calcolava il percorso: in una coda nata
  dopo la linea restava verde. Ora il traffico si rilegge ogni due minuti (ogni
  minuto andando piano o con una coda vicina), con l'arrivo e i minuti di
  traffico che seguono.
- **Navigatore, fermi in coda la linea non è più verde.** Quasi fermi per più
  di un minuto su una strada veloce, il tratto davanti diventa rosso anche se
  la coda non è ancora segnalata; torna normale ripartendo.
- **Vista «Corsie», il traffico sulla corsia giusta.** Le code sulle altre
  strade sono una tinta della corsia vera, nella metà del loro senso di
  marcia, senza uscire sul marciapiede; nelle rotonde la linea del percorso
  resta sull'anello; dove la mappa sa di una coda, il percorso si colora.
- **Android Auto, quanto è traffico.** Sotto il tempo che resta si legge «9
  min + 14 min di traffico»: il viaggio senza coda e la coda a parte.
- **CarPlay, la lente e la casa una volta sola.** Da fermi stavano sia in
  alto sia a lato della mappa; ora solo a lato.

## 1.19.34

- **Navigatore, la mappa sotto l'auto non resta vuota.** Dopo tanta
  autostrada un pezzo di mappa poteva non arrivare più: adesso i pezzi
  vicini passano davanti a quelli lontani, uno che non arriva si richiede, e
  se il disegno si ferma riparte da solo.
- **Navigatore, strade e rotonde più giuste.** Le corsie non cambiano
  larghezza a metà carreggiata, sulle strade principali non compaiono più
  edifici sull'asfalto, e una rotonda a terra non sale più insieme al
  cavalcavia di una sua uscita.
- **Navigatore, il percorso si legge meglio.** La fascia del percorso è più
  chiara e ha i bordi luminosi, di giorno e di notte, e nelle rotonde la
  freccia resta finché non sei uscito.
- **Android Auto, comandi più a portata.** A mezzo schermo i tasti
  rispondono di nuovo al tocco, Segnala e l'audio sono fra i comandi rapidi
  e la ricerca è nel Menu; sugli schermi bassi le indicazioni sono più
  piccole e non coprono la strada.
- **Sul pannello a muro il registro torna leggibile.** Il sensore di
  prossimità scriveva una riga ogni due secondi; ora scrive solo quando
  cambia qualcosa, più una misura al minuto.

## 1.19.33

- **Navigatore, vista «Corsie», i semafori**: sul viadotto non compare più il
  segno del semaforo della strada sotto (né, da sotto, quello del viadotto
  sopra): si vedono solo i semafori della strada su cui sei.

- **Sul pannello a muro la plancia arriva prima dopo un riavvio.**
  All'accensione il Wi-Fi del pannello arriva dopo l'app, e l'app aspettava
  fino a mezzo minuto fra un tentativo e l'altro di collegarsi alla casa: il
  Salone è entrato 35 secondi dopo che la rete c'era già. Sul pannello ora
  riprova al più ogni tre secondi.
- **Sul pannello a muro, all'accensione, una barra dice a che punto è.**
  Sotto il logo dell'accensione di GdAHome OS una barra d'oro cresce dal
  primo secondo, e l'app GdAHome Muro la continua da dove era fino a quando
  la plancia si vede: allora si riempie e la schermata svanisce. È una barra
  sola, con lo stesso logo fermo dall'inizio alla fine: al posto dell'attesa
  animata dell'app (le iniziali, il lampo, i granelli) e dello schermo vuoto
  fra l'animazione di Android e l'app. I passi veri dell'avvio — la plancia
  che si accende, la pagina che si apre — la spingono avanti, e non torna
  mai indietro. Se l'app riparte molto dopo l'accensione (un aggiornamento)
  la barra parte dal 10%. Serve l'animazione d'avvio nuova di GdAHome OS.

- **L'app non resta più a «sto cercando la casa»**: dopo tanti riavvii di
  GdAHome in Home Assistant l'app poteva fermarsi su «casa non connessa»
  finché non si riavviava il telefono. Ora riprova da sola se la casa non
  risponde mentre entra, un tentativo vecchio non fa più cadere quello
  nuovo, un messaggio grande che non si apre non blocca più tutto il resto,
  e un tentativo scaduto non lascia collegamenti aperti.
- **Dopo una prima apertura andata male, l'app torna a dire come va.** Se la
  prima volta la casa non rispondeva, dopo l'app non diceva più «mi sto
  ricollegando» quando il collegamento cadeva, e al ritorno non rileggeva
  plancia e licenza. Ora lo fa sempre.
- **Mettere l'app in tasca e riprenderla subito non la lascia senza casa.**
  Se l'app tornava davanti proprio mentre stava chiudendo il collegamento,
  poteva restare a «casa non connessa» con la casa in realtà collegata.

## 1.19.32

- **Navigatore in auto, a metà schermo**: quando Android Auto divide lo
  schermo e la mappa ha un pannello piccolo, la vista si allontana e si
  inclina un po' di più, così il percorso davanti all'auto si vede invece dei
  palazzi a tutto schermo.

## 1.19.31

- **Navigatore, vista «Corsie», le curve**: le strade non piegano più a
  spigoli. Asfalto, righe e fascia verde seguono la curva insieme.
- **Navigatore, la fascia verde**: resta sul mezzo della corsia senza pieghe
  brusche, non resta più sospesa sopra la strada e nei sottopassi segue la
  strada invece di attraversare il prato.
- **Navigatore, svincoli e viadotti**: parapetti e muri stanno sul bordo
  dell'asfalto, non di traverso sulla carreggiata. Il ponte che passa sopra
  l'auto non lascia più le sue righe bianche sulla corsia.
- **Navigatore, incroci e zebrature**: fra due carreggiate che si separano la
  zebratura è un cuneo ordinato, e la corsia per svoltare a sinistra nasce dal
  lato giusto.

## 1.19.30

- **Salute su Android**: la variabilità del battito (HRV) e la frequenza del
  respiro da Health Connect arrivano con una prossima versione. Su iPhone ci
  sono già, e su Android si vedono quando arrivano da WHOOP collegato.
- **Android, le versioni di prima**: dentro ci sono anche le novità della
  1.19.28 e della 1.19.29, che su Android non erano arrivate nel negozio.

## 1.19.29

- **Le pagine che si aprono**: aprendo Premium o un'altra pagina, non si vede
  più la pagina di prima attraverso quella nuova mentre arriva.
- **Navigatore, vista «Corsie»**: non compaiono più strade e sopraelevate che
  non esistono (strade private, viadotti in costruzione), le gallerie stanno
  sotto le strade, e incroci e zebrature restano dentro l'asfalto.

## 1.19.28

- **Salute, i dati del WHOOP**: quello che l'app WHOOP scrive in Apple Salute
  o in Health Connect arriva anche in GdAHome, con la scritta «da WHOOP»:
  sonno, battito, battito a riposo e ossigeno.
- **Salute, misure nuove**: la variabilità del battito (HRV) e la frequenza
  del respiro; su iPhone anche la temperatura del polso durante il sonno.
- **Salute dopo aver ricollegato il telefono**: le misure partono subito,
  senza aspettare il quarto d'ora.

## 1.19.27

- **Navigatore, vista «Corsie» sotto i cavalcavia**: il ponte che passa
  sopra l'auto resta visibile in trasparenza, invece di sparire tagliato di
  netto.
- **Navigatore, i rettilinei prima di un ponte**: il percorso resta pieno e
  la freccia arancione, senza diventare tratteggiato come se qualcosa li
  coprisse.
- **Navigatore, le ferrovie**: i binari sollevati poggiano su un rilevato,
  non restano sospesi nel vuoto.
- **Navigatore, il riquadro della manovra**: senza la sfocatura sopra la
  mappa, che su Android rallentava la guida.

## 1.19.26

- **Novità**: dopo ogni aggiornamento l'app mostra una volta cosa è
  cambiato, e le note di tutte le versioni si ritrovano in Impostazioni app
  › «Novità».
- **Collegare la casa dallo stesso telefono**: nella pagina «Collega l'app»
  di Home Assistant, aperta dal telefono da collegare, «Apri GdAHome su
  questo telefono» apre l'app che chiede «Collegare questa casa?»; vale anche
  per riabbinare un telefono con l'app rimessa.
- **Navigatore, il riquadro della manovra**: lontano dalla svolta diventa una
  riga sola su un fondo di vetro, e torna grande avvicinandosi; dal menu
  «Dimensione indicazioni» si può tenere sempre grande.

## 1.19.25

- **Il benvenuto**: una pagina sola, con la scheda per collegarsi sullo
  stesso cielo della copertina e il bottone sempre in vista; inserendo il
  codice a mano non si chiede più l'indirizzo di casa.
- **Mac e iPhone**: l'app non si chiude più quando si chiude la finestra
  (sul Mac) mentre il navigatore o la plancia sono aperti.
- **Navigatore, «Voce di guida»**: dal menu si sceglie la voce che parla fra
  quelle italiane del telefono (ascoltandola prima), e anche volume e
  velocità, non più solo dall'auto.
- **Navigatore, vista «Corsie»**: col telefono in orizzontale il menu delle
  viste mostra tutte le voci, «Corsie» compresa.

## 1.19.24

- **Il benvenuto nuovo**: la prima schermata dopo il download ha una
  copertina con le schede che scorrono (la casa, l'energia, il navigatore, la
  sicurezza) e i passi esatti per collegare la casa da Home Assistant.
- **Premium**: la pagina degli abbonamenti ha una veste nuova.
- **Navigatore, vista «Corsie»**: agli svincoli con rampe affiancate la
  fascia verde resta sulla sua rampa, senza saltare sopra il parapetto su
  quella accanto; prima dei sottopassi segue la bretella invece di tagliare
  sul prato.

## 1.19.23

- **Navigatore, vista «Corsie»**: la fascia verde sta dentro la corsia, più
  stretta, e non finisce sulle righe né sul marciapiede, anche alla
  partenza.
- **Navigatore, svolte strette**: dove si gira stretti a destra la fascia gira
  all'incrocio, senza andare oltre e tornare indietro col nodo.
- **Navigatore, raccordi**: agli incroci a triangolo la fascia prende il
  raccordo come si guida, senza l'uncino «<».
- **Navigatore, sensi unici**: il controllo delle strade davanti lascia
  sempre disegnare lo schermo, e si ferma da solo dopo un numero fisso di
  pezzi.

## 1.19.22

- **Navigatore, sensi unici**: la linea del percorso si rimette sulla
  carreggiata giusta lungo tutto il percorso, subito, anche a chilometri di
  distanza e con la mappa spostata col dito, non solo arrivandoci vicino.
- **Navigatore, ferrovie**: ai passaggi a livello la strada resta a terra,
  senza un ponte che non c'è; dove la strada passa sopra i binari, i binari
  scendono sotto in trincea.
- **Navigatore, vista «Corsie»**: la fascia verde del percorso resta
  sull'asfalto e va liscia anche attorno alle isole e alle rotonde, senza
  zig-zag e senza denti.
- **Navigatore, assistenza**: nel menu, «Copia il percorso per
  l'assistenza» copia il percorso da mandarci quando la linea non va.
- **Campanello**: nella notifica di chi ha suonato la foto si vede subito.

## 1.19.21

- **Navigatore, la linea del percorso sulla strada giusta**: anche quando
  alla partenza il GPS non c'è ancora o le strade attorno arrivano tardi,
  la linea si rimette da sola sulla carreggiata giusta e non taglia più
  fra un ramo e l'altro degli incroci a triangolo.
- **Navigatore, la linea dove si guarda**: spostando la mappa col dito, la
  linea del percorso resta quella in 3D attaccata all'asfalto anche lontano
  dall'auto.
- **Navigatore, al semaforo**: fermi da qualche secondo, la freccia si
  porta dove l'auto è davvero invece di restare qualche metro indietro.
- **Navigatore, le rotonde**: nella vista «Corsie» la rotonda ha il suo
  anello e l'isola in mezzo, e le strade che arrivano si fermano al bordo
  invece di finirci dentro con linee e marciapiedi.

## 1.19.20

- **Navigatore, strade in 3D**: le curve sono arrotondate, senza spigoli, e
  nelle vie strette con le case a filo strada la strada si stringe invece di
  entrare nelle case.
- **Navigatore, viadotti e svincoli**: ponti e rampe stanno all'altezza di
  quello che scavalcano davvero, salgono e scendono senza scalini né salite
  impossibili, e agli svincoli e alle biforcazioni le carreggiate non
  entrano più una dentro l'altra. Le strade che si uniscono o corrono
  affiancate stanno alla stessa quota.
- **Navigatore, vista «Corsie» sui viadotti**: la telecamera segue la quota
  dell'auto e niente (ponti, piloni) si mette più fra la telecamera e
  l'auto; i piloni non stanno più sull'asfalto delle rampe di sotto; nei
  sottopassi la linea del percorso è tratteggiata; la zebratura c'è solo
  nel triangolo dove le strade si dividono; la linea del percorso e le
  corsie non fanno più salti.

## 1.19.19

- **Navigatore in auto, zoom e dito**: nella vista «Corsie» i tasti + e −
  funzionano anche da fermi (prima da fermi + non cambiava niente, e con −
  la vista finiva lontana e in alto); con la scena 3D la mappa si sposta
  col dito, e torna sull'auto da sola o con «Centra».
- **Navigatore, la freccia dov'è l'auto**: la freccia usa anche
  l'accelerometro del telefono, e sente le frenate e le ripartenze quando
  succedono invece che un secondo dopo col GPS. Al semaforo si ferma dove
  ci si ferma e non torna più indietro; andando sta sull'auto. Il telefono
  impara da solo com'è messo nel supporto con qualche frenata (se lo si
  sposta, reimpara). Nella diagnosi di Android Auto, «La freccia: frenate e
  ripartenze» dice se l'auto passa la sua velocità e se l'accelerometro è
  pronto.
- **Navigatore, rotonde**: entrando piano in una rotonda la freccia non
  salta più avanti sull'anello prima dell'auto.
- **Navigatore, viadotti e svincoli**: niente più linee bianche di
  traverso sulla carreggiata dove una rampa si stacca dal viadotto, né
  pareti in mezzo alle corsie o nella zebratura fra due rampe.
