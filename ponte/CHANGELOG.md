# Cosa cambia, giro per giro

Questo è quello che Home Assistant fa vedere quando dice «Aggiornamento
disponibile»: prima di premere si legge cosa arriva.

**Dalla 1.5.0 il numero è di GdAHome.** Fino alla 1.4.32.16 era quello della
plancia che l'add-on ha dentro, e il quarto numero — `1.4.32.2` — erano le
correzioni dell'add-on fra due plance. Ma GdAHome è più della plancia che
serve: è l'app sul telefono, il ponte in casa, il tramite che fa entrare da
fuori. La plancia dentro continua a dire la sua, e si legge nella console,
alla riga «Versione» della Panoramica. Sono due numeri perché sono due cose.

**Dalla 1.19.19 qui c'è solo l'add-on.** L'app sul telefono ha numero e note
suoi (`app/CHANGELOG.md`): un rilascio dell'app non fa più comparire un
aggiornamento dell'add-on che dentro non ha niente di nuovo, e al contrario.

## 2.1.1

- **Integrazioni: quello che colleghi va da solo nella plancia.** Finita la procedura, GdAHome guarda quali dispositivi sono arrivati, dice cos'è ognuno e in quale sezione l'ha messo, e riempie i dati: luci, prese, tapparelle, clima, telecamere, serrature, porte e movimento, sonde nelle loro stanze, elettrodomestici, robot, auto e moto, colonnina, antifurto, inverter e batterie, lettori, citofono, UPS. «Apri» porta nella sezione giusta.
- **Integrazioni: quello che c'era resta com'era.** Non tocca quello che hai già configurato e non lo raddoppia. Se un dispositivo non lo riconosce non tira a indovinare: lo lascia da parte col tasto «Scegli dove».
- **Integrazioni: anche quelle già collegate.** Tocca una voce e premi «Metti nella plancia».
- **Integrazioni: fuori da «Configura Entità».** Hanno la loro tessera nella pagina Configurazione, con scritto quante cose sono collegate, quali sono da guardare e quali sono state trovate in rete. Si aprono in una finestra loro.
- **Pannello a muro: la stanza senza letture in alto riempie lo schermo.** In una stanza di soli interruttori e serrande, senza luci, temperatura o antifurto da riassumere sotto il titolo, i riquadri si schiacciavano in righe di un dito e il resto restava vuoto.
- **La pagina Configurazione ha un aspetto nuovo.** In alto le due porte, Integrazioni e Configura Entità; sotto l'aspetto, con ogni tema che mostra i suoi colori veri; in fondo l'aiuto.
- **Pagina dell'add-on: le schede in alto ci stanno tutte.** Su un tablet, un pieghevole aperto o col testo ingrandito, «Avanzate» usciva dal riquadro e tutta la pagina scorreva di lato, tagliata a sinistra. Ora su quegli schermi l'icona sta sopra la parola, in una riga sola.

## 2.1.0

- **Integrazioni: un posto solo per collegare la casa.** È la prima voce del Config. Auto e moto, centrali antifurto, inverter e batterie, elettrodomestici, clima, luci, telecamere e il resto, divisi per famiglia: si tocca la famiglia, poi la marca, e si risponde alle domande. Alla fine «Scegli cosa mostrare» porta nella sezione giusta.
- **Integrazioni: si cerca per marca o per cosa.** «Lavatrice» trova tutte le marche che ne fanno una. Di ogni marca si legge se funziona in casa o se passa da internet.
- **Integrazioni: si vede come sta quello che è collegato.** Quante cose ci sono, quali non rispondono o chiedono di rientrare, e quelle già trovate in rete che aspettano solo una conferma. Da lì si ricaricano, si cambiano le opzioni e si scollegano.
- **Integrazioni: si legge chi le scrive.** Quelle col segno «GdAHome» sono nostre, viaggiano nell'add-on e sono libere; le altre sono di Home Assistant, e collegarle da qui è di GdAHome Premium. Cercarle e guardarle è per tutti quelli che amministrano Home Assistant.
- **Batterie del fotovoltaico: salute e capacità reale.** In Energia › Batterie ogni pacco dice quanto tiene davvero. Se il BMS pubblica la salute si usa quella; se no si stima dalle scariche degli ultimi 60 giorni, e c'è scritto «stima»: vale quanto la percentuale del BMS. Per la salute stimata serve la capacità scritta sull'etichetta, in Ah o in kWh, nella scheda delle batterie nel Config.
- **La pagina dell'add-on ha un aspetto nuovo**, col logo di GdAHome, sul telefono e sul computer.

## 2.0.59

- **Auto: la frenata che recupera non è più scambiata per una ricarica.** Mentre recupera in frenata l'auto manda lo stesso segnale di quando è attaccata alla presa, con la corrente che entra in batteria. Se l'ultima lettura arrivava appena parcheggiata, restava «In carica» con qualche decimo di kW e nessun cavo. Ora per dirsi in carica l'auto dev'essere ferma in P e deve esserci la spina, o una corrente da ricarica vera.
- **Auto: tre potenze separate.** Quella che l'auto sta usando, quella che recupera in frenata — nuova, fra gli «Altri dati» — e quella che arriva dal cavo: ognuna per conto suo, e a zero quando non è il suo momento.
- **Auto: una lettura vecchia non vale più come se fosse di adesso.** Quando l'auto si addormenta continua ad arrivare la sua ultima lettura. Ora, se tace da un quarto d'ora, non risulta più in carica e i kW vanno a zero.
- **Auto: la «Salute batteria» mostra sempre tutte e tre le caselle.** Con la sola resistenza già misurata, capacità e salute non comparivano affatto. Ora ci sono, e sotto si legge a che punto è la misura: quanta batteria si è già vista caricare, sul 30% che serve.
- **Auto: capacità e salute arrivano prima.** Una pausa della colonnina, un silenzio dell'auto o un riavvio di Home Assistant facevano buttare via la ricarica che si stava misurando. Ora non si perde, e quella in corso conta già, senza aspettare di staccare il cavo.

## 2.0.58

- **Auto: la «Salute batteria» adesso c'è davvero, in «Stato auto».** Il blocco era stato aggiunto solo alla pagina Auto di prima, e chi usa la pagina nuova — cioè quasi tutti — non poteva vederlo, qualunque cosa fosse configurata. Ora la pagina nuova lo mostra: capacità, salute e resistenza, ognuna col suo storico al tocco, e «La stima parte dopo qualche ricarica» finché i numeri non ci sono.
- **Auto: Capacità stimata, Salute e Resistenza interna si compilano da sole nel Config.** Le tre entità nascevano soltanto insieme al primo numero, quindi non c'era niente da scegliere. Ora ci sono da subito per le auto che mandano volt e ampere della batteria, e un'auto già associata le aggancia da sola, senza rifare niente. Anche con più auto.
- **Auto: la resistenza interna non usciva mai.** Il calcolo voleva due letture più vicine di quanto l'auto venga letta. Ora bastano le letture normali.
- I numeri arrivano dalle ricariche: per capacità e salute ne servono abbastanza da sommare almeno 30 punti di batteria, ognuna di almeno 10 punti e con la batteria non fredda. Valgono le ricariche fatte da quando l'auto è collegata.

## 2.0.57

- **A colpo d'occhio, i cerchi dell'energia aprono lo storico.** Nel riquadro Fotovoltaico, toccando un cerchio — Solare, Rete, Batteria o Casa — si apre l'andamento di quel dato, come già succede nella plancia grande. Vale in tutte e tre le viste: nell'Istantanea la potenza del momento, nel Giornaliero e nel Mensile il conto del giorno o del mese. Prima i cerchi non rispondevano al tocco.
- **Auto: la salute della batteria si vede anche sulle auto collegate da prima.** Il blocco «Salute batteria» legge la tensione del pacco e le stime che ne derivano. Queste letture sono arrivate dopo, e un'auto collegata prima non le aveva agganciate: aggiornare non bastava a farle comparire. Ora la pagina Auto le ritrova da sé al primo caricamento, senza dover rifare l'abbinamento. Le mappature scelte a mano non si toccano.

## 2.0.56

- **Il blocco «Salute batteria» si vede anche con l'auto a riposo.** Bastava collegare la tensione del pacco una volta, ma il blocco pretendeva che quel dato arrivasse proprio in quel momento: con l'auto addormentata — quando il sensore dei volt risulta «non disponibile» — spariva, e sembrava che non tenesse mai i dati. Ora, se la tensione è collegata, il blocco «in attesa» resta, e i numeri si riempiono da soli dopo le ricariche.
- **Salvando l'auto dalla configurazione non si perdono più i comandi della colonnina.** Chi salvava l'auto in uso si vedeva sparire le modalità di carica e la ricarica notturna, e rimetterle non bastava perché il salvataggio successivo le ricancellava. La colonnina è della casa: ora resta dov'è anche dopo aver salvato l'auto.

## 2.0.55

- **Il blocco «Salute batteria» si vede subito, anche prima delle stime.** Finora il blocco nasceva solo quando i tre dati c'erano già, e dopo qualche ricarica: chi aveva appena collegato l'auto non lo vedeva e non sapeva che stava arrivando. Ora, se l'auto manda la tensione del pacco — il segno che la stima si potrà fare — il blocco compare lo stesso, con la barra spenta e la riga «La stima parte dopo qualche ricarica», e i numeri si riempiono da soli quando ci sono. Per un'auto che quella tensione non la dà, il blocco non compare affatto.

## 2.0.54

- **La salute della batteria, a colpo d'occhio nella pagina Auto.** I tre dati sulla salute del pacco — la capacità stimata in kWh, la salute in percento e la resistenza interna — prima finivano in fondo, fra gli «Altri dati». Ora hanno il loro blocco nella pagina Auto: una barra che mostra a che punto è la salute e le tre cifre accanto, una di fianco all'altra. Nasce solo quando l'auto li dà, e resta pulito quando non ci sono.

## 2.0.53

- **L'auto dal portale racconta molto di più.** «Vedi se possiamo recuperare tutti i dati che vengono trasferiti dell'auto.» Chi legge l'auto dal portale dati europeo prima vedeva il minimo; ora ogni dato che il portale manda ha la sua voce, e nasce solo se l'auto lo dice: cofano, tetto apribile, luci di posizione, chilometri e giorni al tagliando e al cambio dell'olio, livello dell'olio, AdBlue, l'ultimo viaggio e il conto dall'ultimo rifornimento, le medie di lungo periodo, altitudine, direzione, umidità fuori, la batteria a 12 V. Tutto il resto che arriva si trova in una voce sola, «Altri dati», con ogni campo nei dettagli; la posizione non ci finisce mai.
- **La salute della batteria, senza officina.** «Vedi se riusciamo a recuperare anche lo stato batteria e le prestazioni delle celle.» Le singole celle l'auto non le manda a nessuno: restano dentro la centralina. Ma da tensione, corrente e carica del pacco l'auto ora stima la capacità (quanti kWh vale il 100 %, dall'energia entrata nelle ricariche divisa per i punti guadagnati), la salute in percento rispetto al valore da nuova, e la resistenza interna del pacco, che cresce quando la batteria invecchia. Sono stime sul pacco intero, non misure cella per cella, e si affinano dopo qualche ricarica.
- **Porte chiuse non più segnalate aperte, e la diagnostica più riservata.** Sul portale un'auto tutta chiusa risultava con portiere, bagagliaio e finestrini «aperti»: ora sono letti bene. E il file di diagnostica non contiene più l'indirizzo di rete dell'auto né i numeri della SIM.

## 2.0.52

- **Una moto a benzina non mostra più la ricarica.** «Se la moto non è elettrica non deve prendere i dati di evcc.» Chi aggiunge lo scooter sceglie «Moto», marca e modello, e la tendina del motore non la tocca: la pagina lo trattava da elettrico, con la linguetta Ricarica, il limite di carica e le ricariche di casa di un'altra macchina. Ora una moto di cui nessuno ha detto il motore vale come termica, a meno che la marca o il modello siano elettrici, o abbia una batteria di trazione o i kWh. Nel Config la tendina «Motore» dice quello che la pagina ne pensa, e chi sceglie «Elettrica» la ritrova.
- **Le integrazioni si aggiornano da sole con l'add-on.** «Devi far in modo che quando si aggiorna l'add-on vengono aggiornate anche tutte le integrazioni automaticamente.» Le integrazioni che l'add-on porta e che hai già in casa (antifurto, GdANav, GdAAuto, audio) ora lo seguono senza tasti: anche quelle messe da HACS o a mano, se l'add-on ne porta una uguale o più nuova (una più nuova della sua resta dov'è). E siccome Home Assistant carica la copia nuova solo ripartendo, quando ne cambia una che stai usando l'add-on lo riavvia, una volta sola. Chi preferisce dare il riavvio dalla plancia spegne «Le integrazioni si aggiornano da sole con l'add-on» nelle opzioni avanzate dell'add-on.
- **L'auto che dava «errore 403» si legge di nuovo, per un'altra strada.** «…continua a dare errore.» GdAAuto sale alla 0.9.0. Per il marchio il cui cloud dell'app da giugno risponde solo all'app ufficiale ora c'è il portale dati europeo del costruttore (EU Data Act): nel Config, in «Auto e viaggi», scegli il marchio e scrivi email e password dell'account. Prima, una volta, dal browser va creata sul portale la richiesta dei dati dell'auto: i passi sono scritti nel modulo. Si legge soltanto, ogni quarto d'ora circa — batteria, autonomia, chilometri, ricarica, posizione, serrature, porte — e niente comandi; i primi dati arrivano qualche ora dopo la richiesta, e nel frattempo la voce dice che sta aspettando. Email e password restano in Home Assistant, perché il portale non dà altro modo di restare collegati. La voce vecchia, quella che dà errore, va tolta e rifatta. Questa strada non l'abbiamo potuta provare su un account vero: se non entra, il modulo dice il perché.
- **La linguetta Viaggi c'è solo se ha qualcosa da dire.** «Anche i viaggi, se non ci sono, non devono uscire.» Senza contachilometri apriva soltanto «per i km di ogni giorno serve il contachilometri»: adesso non si disegna, per le moto e per le auto. E quando di linguette ne resta una sola, la striscia non c'è.

## 2.0.51

- **Le ricariche si rimettono dalla pagina Auto.** «Continuo a non vedere i dati di ricarica.» La casella «Energia wallbox oggi» persa aggiungendo il secondo veicolo andava rimessa a mano, ma con due veicoli la riga sta dietro la matita di un veicolo, in fondo a una lista lunga, e non si trovava. Ora sotto «Ricariche a casa», quando manca, ci sono due tasti: «Usa …» mette con un tocco il contatore, se in casa ce n'è uno solo che può essere lui (un'energia, della colonnina, di oggi); «Scegli il contatore» apre il Config davanti a quella riga, con la scheda del veicolo già aperta. Li vede solo chi può configurare.
- **GdAAuto viaggia con l'add-on anche se l'avevi messa da HACS.** «Deve viaggiare nell'add-on, non aggiornamento separato.» Una GdAAuto di HACS restava alla sua versione — e le moto non si vedevano — finché non la aggiornavi da HACS. Nel Config, in «Auto e viaggi», c'è il tasto «Falla viaggiare con l'add-on»: mette la versione dell'add-on al posto di quella che c'è, i veicoli collegati restano, e da lì si aggiorna con l'add-on. Serve un riavvio di Home Assistant. In HACS resta in elenco: se da lì la aggiorni o la togli, l'add-on la rimette da solo entro un minuto. Vale anche per GdANav.
- **Il veicolo si collega dal Config, sempre.** «Devi dare la possibilità di aggiungere l'integrazione di GdAAuto senza farlo da dispositivi.» Con una GdAAuto di HACS il blocco diceva soltanto «GdAHome non la tocca», e il veicolo si collegava solo da «Dispositivi e servizi». Ora «Collega la tua auto» c'è comunque, con la stessa procedura guidata: la marca, l'accesso, il veicolo.

## 2.0.50

- **Il Report dell'energia nell'anno nuovo.** «Report energia non compare
  2027.» La tendina dell'anno aveva gli anni scritti a mano e si fermava al
  2026: il primo gennaio restava vuota, e il Report senza anno. Adesso gli
  anni fino a quello in corso ci sono sempre, da soli, anche su un pannello
  rimasto acceso a cavallo di Capodanno.
- **Associando un secondo veicolo non spariscono più le ricariche.** «Ho
  associato il secondo veicolo e mi sono scomparse le ricariche auto.» La
  colonnina è della casa, non di una macchina; ma aggiungendo un veicolo
  nuovo le sue caselle — l'energia di oggi, la potenza, il cavo — venivano
  svuotate insieme a quelle dell'auto, e la carta delle ricariche se ne
  andava. Adesso un veicolo nuovo parte vuoto solo nelle caselle sue, e
  quelle della colonnina restano dove sono. **Se ti è già successo**: in
  Config → Auto e viaggi riscegli una volta «Energia wallbox oggi (kWh)», e
  la carta torna.
- **Le moto, coi loro modelli.** «Nella gestione auto prevedi di gestire
  anche le moto, con i modelli moto.» Scelto «Moto» per un veicolo, marca e
  modello si scelgono fra quelli delle moto e degli scooter — una trentina di
  marche — e tornando ad «Auto» una marca di sole moto se ne va col suo
  modello. La pagina parla di una moto: il titolo, il disegno, «Stato moto»,
  le ruote «Anteriore» e «Posteriore»; e due gomme gonfiate diverse, come
  vuole una moto, non passano più per una gomma sgonfia.
- **Il mantenitore di carica.** «Ho una presa smart dove ho collegato il
  mantenitore di carica della batteria: quindi on/off e potenza.» Ogni
  veicolo ha due caselle nuove in Config — la presa e la sua potenza — e
  nella pagina compare la carta del mantenitore: dice cosa sta facendo dai
  watt che passano (in carica, in mantenimento, spento, acceso ma senza
  assorbire), mostra la batteria a 12 V se c'è, e ha il tasto che accende e
  spegne la presa.
- **Sul pannello a muro il nome della pagina non si taglia più.** «Non
  entrano i nomi della sezione: esce "AU…", "CLI…".» La testa del pannello
  prendeva le misure una volta, e se in quel momento l'ora e i gradi erano
  fatti di cifre strette (le 11:11, 11°) lo spazio restava quello anche
  quando le cifre si allargavano: il nome della pagina finiva coi puntini.
  Adesso l'ora e i gradi tengono sempre il posto delle cifre più larghe, il
  nome resta intero a qualunque ora, e sul pannello piccolo restano scritti
  anche i nomi di tutte le linguette.
- **GdAAuto dentro GdAHome.** «Pensa di integrare GdAAuto direttamente in
  GdAHome, come abbiamo fatto con l'antifurto e il resto.» In Config → Auto e
  viaggi c'è «Aggiungi l'integrazione GdAAuto»: l'add-on la porta con sé e la
  mette in Home Assistant con un tasto — poi un riavvio, una volta sola —
  senza passare da HACS, e da lì in poi la tiene aggiornata. «Collega la tua
  auto» apre la sua procedura nel foglio della plancia: si sceglie la marca,
  e dove il costruttore fa entrare dal suo sito il link si apre con un tasto,
  invece di stare scritto in mezzo al testo. Collegato il veicolo, «Aggiungi
  da un'integrazione» lo riconosce e riempie le caselle da solo. Chi ha già
  GdAAuto da HACS non cambia niente: GdAHome non la tocca.
- **GdAAuto legge anche le moto.** «Devi sviluppare anche le integrazioni per
  moto, tra cui Zontes.» La GdAAuto che l'add-on porta (0.8.0) ha quattro
  marche di moto e scooter lette dal loro cloud, in sola lettura: Zontes,
  NIU, Zero Motorcycles e Silence. Si vede solo una moto che la sua app vede
  anche da lontano: per Zontes serve il modulo 4G, e una moto che parla con
  l'app solo col Bluetooth non manda niente. Una moto collegata così entra in
  GdAHome già come moto, con la sua batteria a 12 V. Le quattro marche sono
  scritte sui protocolli delle app e non sono ancora state provate su una
  moto vera: se la tua non entra, faccelo sapere.

## 2.0.49

- **A chi non ha la plancia di casa arriva solo quello che la sua plancia
  mostra.** «È arrivata la notifica che l'antifurto non si è attivato su un
  telefono dove non ha quella plancia. Verifica a fondo tutte le notifiche.»
  Era «La Notte non si è inserita». Fin qui, per mandare una notifica
  dell'antifurto a un telefono con una plancia sua, bastava che in quella
  plancia un antifurto ci fosse: non si guardava se era _quello_. E così per
  il resto: bastava la sezione accesa. Ma le notifiche nascono dalla plancia
  di casa — le sue centrali, i suoi elettrodomestici, le sue porte, le sue
  persone — e una plancia in più con la stessa sezione accesa mostra altre
  cose. Adesso, per chi non ha la plancia di casa, la regola è una sola e
  vale per tutte: **una notifica arriva solo se parla di qualcosa che la sua
  plancia ha** — quella centrale, quella telecamera, quel sensore, quella
  persona, quell'animale. Vale per l'antifurto scattato, «stai entrando»,
  inserito e disinserito, «sei uscito e l'antifurto è spento», la Notte
  automatica, fumo gas e acqua, il campanello, il movimento, porte e
  finestre, il blackout, gli elettrodomestici, il frigo, la pioggia, la
  pappa, chi arriva e chi esce. Una notifica che non dice di cosa parla, a
  quei telefoni non arriva. Restano com'erano la prova che si preme da sé, i
  propri viaggi, l'avviso che c'è un'app nuova, e quello che gli è mandato
  per nome. Chi ha la plancia di casa riceve tutto come prima.
- **Un telefono che non ha ancora detto quale plancia usa.** Finché l'app non
  lo diceva, la casa prendeva la prima plancia che quella persona può
  aprire: quasi sempre quella di casa, e allora le arrivava tutto. Adesso
  prende quella fatta per lei — la plancia che la nomina fra i suoi utenti —
  e solo chi non è nominato da nessuna parte resta sulla prima.

## 2.0.48

- **Le notifiche della casa intera solo a chi ha la plancia di casa.** «Anche
  questa notifica non deve uscire a chi non ha la plancia principale: le
  notifiche non devono portare cose a utenti che non le devono vedere.» Era
  «La tua giornata», il riepilogo della sera, arrivata al telefono di chi ha
  una plancia sua: bastava che in quella plancia la Home o l'energia fossero
  accese. Ma il riepilogo racconta tutta la casa. Adesso, a chi non ha la
  plancia principale:
  - **non arrivano** il riepilogo della sera (e le batterie da cambiare che
    viaggiano con lui) né i suggerimenti dell'assistente, e la pagina «La tua
    giornata» dell'app non gli si apre;
  - **arrivano solo se sono per lui, per nome**, le notifiche personalizzate,
    i messaggi scritti dalla Home e quelle delle automazioni di Home
    Assistant: «a tutti» non basta più. Di queste ultime vede in elenco solo
    quelle che in Home Assistant vanno proprio al suo telefono — le altre non
    le vede, non le può accendere e non le può girare ad altri telefoni — e
    degli altri telefoni della casa non vede più nome e modello;
  - **non può farsi una notifica personalizzata** su un'entità qualunque della
    casa: gliela fa chi amministra, col suo nome;
  - **il campanello** di una telecamera che non gli si mostra non suona da
    lui;
  - **gli allarmi di fumo, gas, allagamento e monossido** gli arrivano solo
    da un sensore che la sua plancia ha: «anche l'allarme fumi deve sempre
    comandare cosa quell'utente vede». Prima arrivavano a tutti, da qualunque
    sensore della casa. Se vuoi che gli arrivi, metti quel sensore nella sua
    plancia.

  Restano com'erano le notifiche delle sezioni che la sua plancia ha. Per chi
  ha la plancia principale non cambia niente: gli allarmi gli arrivano sempre,
  da tutta la casa. Le voci che non gli
  arrivano non compaiono più fra quelle da scegliere nell'app.

## 2.0.47

- **La Config solo a chi amministra.** «A colpo d'occhio c'è il configura in
  alto, presente anche su un utente non admin.» A chi in Home Assistant non
  amministra restavano in vista la chiave inglese del Colpo d'occhio, e nella
  plancia l'ingranaggio e la linguetta della Config: si aprivano, ma quello
  che cambiava non gli si salvava. Adesso non li vede più, come già non vedeva
  la voce «Configurazione» nel menu dell'app. Per chi amministra non cambia
  niente, e la casella «Utente admin» continua a riservare la Config a chi
  nomina.

- **Colpo d'occhio su iPhone: il video a schermo intero si vede.** «Se clicco
  a schermo intero su iPhone non si vede.» Premendo «Schermo Intero» nel
  video di una telecamera l'immagine spariva, e nella finestra restava solo
  il tasto: su iPhone il video a tutto schermo finiva dietro la pagina.
  Adesso le sta davanti, con la ✕ per uscire.

- **Le notifiche seguono la plancia di chi le riceve.** «A un utente ho messo
  solo le telecamere, ma gli arrivano le notifiche di quando si attiva
  l'antifurto: lei l'antifurto in quella plancia non ce l'ha.» Finora bastava
  che la sezione Sicurezza fosse accesa. Adesso inserimenti, disinserimenti,
  allarme scattato e «stai entrando» arrivano solo a chi nella sua plancia ha
  una centrale (o i tasti dell'antifurto su misura). Con una plancia a colpo
  d'occhio arriva solo quello che i suoi riquadri mostrano: telecamere,
  antifurto, energia. Il movimento arriva solo dalle telecamere che a quella
  persona si mostrano. Fumo, gas e acqua arrivano sempre, a tutti. Per chi usa
  la plancia principale non cambia niente.
- **Colpo d'occhio: la ✕ dei popup è un tasto grande con scritto «Chiudi».**
  «Ingrandisci il simbolo x con scritta chiudi nei popup.» Era un tondino in
  un angolo, facile da mancare col dito.

## 2.0.46

- **Centrali di altre marche: adesso Hikvision c'è davvero.** «Non esce
  Hikvision.» La marca era nell'add-on dalla 2.0.43, ma in Home Assistant
  restava la copia di prima dell'integrazione delle centrali, quella senza:
  l'add-on la ricopia solo quando il suo numero di versione cambia, e quel
  numero non era salito. Adesso sale, e la copia nuova arriva da sola
  all'avvio dell'add-on. **Poi serve riavviare Home Assistant, una volta:**
  lo dice anche la Sicurezza del Config, col tasto per farlo.
- **Hikvision: anche AX Hub e AX Hybrid PRO.** «Cerca di integrare più
  centrali, anche di Hikvision.» La stessa voce adesso copre tutta la
  famiglia AX che si collega in rete di casa: AX PRO, AX Hub e AX Hybrid PRO,
  quella con le zone filate insieme a quelle senza fili (una zona filata
  risulta aperta quando la centrale la dà scattata, e ferma l'inserimento
  come le altre). Le versioni nuove vogliono sapere a che titolo si entra, e
  adesso glielo si dice; e se la centrale risponde solo in HTTPS basta
  scrivere la porta 443. Resta in prova: è provata contro una centrale
  finta, non ancora su una vera.
- **Le marche col loro nome.** Nell'elenco di «Aggiungi centrale di un'altra
  marca» le marche uscivano coi nomi interni — «elmax», «satel» — invece che
  con quelli scritti per chi legge, che dicono anche quale modello e quale
  scheda serve. Vale per tutti gli elenchi delle procedure guidate aperte
  dalla plancia.
- **Tecnoalarm e processori audio: le correzioni rimaste a metà.** Per lo
  stesso motivo non erano arrivate nelle case due correzioni
  dell'integrazione Tecnoalarm (una lettura persa non spegne più tutte le
  entità, e le letture fino a ogni 2 secondi) e una dei processori audio (due
  moduli dal nome simile hanno ognuno le sue entità). Arrivano con questo
  aggiornamento, e valgono dal riavvio di Home Assistant.

## 2.0.45

- **Pannello a muro: a riposo lavora meno.** Con «Pagine tenute pronte», sotto
  le foto del riposo restavano dipinte tutte le schede preparate, e il
  pannello se le portava dietro a ogni fotogramma: la neve delle feste andava
  a scatti e il processore restava occupato a metà. Adesso a riposo le schede
  dormono anche loro; resta pronta solo quella a cui il risveglio torna, che
  si apre svelta come prima, e le altre si ripreparano da sole qualche
  secondo dopo, a pannello fermo.
- **Analisi hardware dei pannelli: «Il riposo misurato».** L'analisi manda il
  pannello a riposo e misura il lavoro com'è, poi togliendo una cosa alla
  volta (le schede sotto, quello che si muove), e dice che cosa pesa. Alla
  fine il pannello torna com'era.

## 2.0.44

- **Correzioni.** Sul pannello a muro, nel Clima rapido, le carte del Caldo
  riempiono tutta la riga come quelle del Freddo: con sei termosifoni su due
  righe restava una fascia vuota a destra e a sinistra.
- **Pannello a muro: il primo tocco su una scheda è svelto come gli altri.**
  Con «Pagine tenute pronte» il pannello non aspetta più il dito: qualche
  secondo dopo l'avvio, a pannello fermo, prepara da solo le altre schede,
  una alla volta, e per il Clima anche Caldo e Freddo. Prima ogni scheda,
  la prima volta dopo un avvio o un aggiornamento, si costruiva al tocco.
  Le schede con una telecamera non si preparano: si aprono come sempre.
- **Analisi hardware dei pannelli.** Il lavoro «per filo» è diviso per il
  tempo vero passato fra le due letture: su un pannello lento le percentuali
  uscivano gonfiate.

## 2.0.43

- **I processori audio ControlSpace nel mixer del pannello a muro.** «Cerca di
  fare integrazione direttamente per questi prodotti.» L'add-on porta con sé
  un'integrazione nuova, «GdAHome Audio», per i processori EX-440C, EX-1280C
  ed EX-1280: parla col processore in rete di casa, sulla sua porta dei
  comandi (10055), e mette in Home Assistant un cursore in dB, un muto e uno
  strumento del segnale per ogni ingresso e ogni uscita, senza scrivere
  niente. Nelle opzioni si aggiungono, per nome o per numero, i moduli del
  progetto (guadagni, ingressi, selettori di sorgente), i gruppi, i preset e i
  canali in più (rete audio, USB). Dove il processore lo permette avvisa da
  solo quando qualcosa cambia; altrimenti l'integrazione rilegge ogni dieci
  secondi. Gli strumenti si leggono una volta al secondo, e si può cambiare
  (da cinque volte al secondo a mai): sono molte letture, conviene tenerle
  fuori dallo storico di Home Assistant.
- **Si aggiunge dal Config, in cima alla pagina Mixer.** «Aggiungi il
  processore audio» la mette in Home Assistant, che la vede dopo un riavvio —
  una volta sola: poi l'add-on la tiene al passo da sé. «Collega un
  processore» chiede indirizzo e modello, e «Porta i canali nel mixer»
  aggiunge in fondo ingressi e uscite, ognuno già col suo muto e i suoi led, e
  i preset come tasti. Quello che nel mixer c'è già non si tocca. Il blocco lo
  vede solo chi amministra la casa.
- **Nessuno l'ha ancora provata su un processore vero.** È scritta sul
  documento dei comandi del costruttore e provata contro un processore finto
  fatto su quel documento: chi ne ha uno ci dica come va. Un modulo scritto
  col nome sbagliato non ferma il resto, e si legge nella diagnostica; un
  volume chiesto su un canale in muto — che il processore ignora — viene
  tenuto da parte e dato quando il muto si toglie. Per provare a mano c'è il
  servizio `gdahome_audio.manda`, che manda un comando e riporta la risposta
  (quelli che cambiano l'indirizzo o riavviano il processore non passano).
- **La centrale d'allarme Hikvision.** «Vuoi aggiungere centrale allarme
  hikvision.» Fra le marche di «GdAHome Antifurto» adesso c'è anche Hikvision
  AX PRO: in rete di casa, senza cloud, parlando con la pagina web della
  centrale. Si scrivono indirizzo, utente e password — la password non
  viaggia mai in chiaro — e in Home Assistant arrivano le aree, con «Fuori» e
  «In casa», e le zone, con aperta, esclusa, allarme e manomissione. Si
  comanda con l'utente scritto, come dall'app: serve un amministratore o un
  operatore, non l'installatore, e conviene farne uno apposta. Una zona si
  può escludere da qui, quindi vale anche «Inserisci escludendo le aperte».
  **Nessuno l'ha ancora provata su una centrale vera:** è scritta su una
  libreria pubblica e provata contro una centrale finta, chi ne ha una ci
  dica come va.

## 2.0.42

- **Pannello a muro: con le «Pagine tenute pronte», la pagina si vede al
  tocco.** «Passaggio freddo caldo ancora lento.» La pagina messa via restava
  impaginata ma non dipinta, e a ogni ritorno la scheda video la ridisegnava
  intera: sui pannelli da quattro pollici è lì che passavano da cinquanta a
  duecentocinquanta millesimi. Ora una pagina ferma resta dipinta sotto quella
  che si guarda, e tornarci — dal riposo, da un'altra scheda, nel Clima fra
  caldo e freddo — la mostra dentro il tocco stesso, con l'ora giusta; i
  valori cambiati nel frattempo arrivano un attimo dopo. Al banco, col
  processore rallentato sei volte, fra caldo e freddo il primo fotogramma
  passa da 55 a 25 millesimi e il ridisegno da otto riquadri a nessuno. Una
  pagina dove qualcosa si muove, o con un grafico, messa via si spegne come
  prima. Vale solo con l'interruttore acceso; quanto si guadagna sulla scheda
  video del pannello vero lo dice la diagnosi.
- **Pannello a muro: Freddo e Caldo al centro, più grandi.** «I tab freddo
  caldo mettili al centro e un po' più grandi»: nel Clima rapido e in quello
  coi termostati.
- **Pannello a muro, mixer: i preset della sala.** Per le sale che hanno le
  loro impostazioni già fatte — solo parlato, parlato e video, solo musica —
  una riga di tasti sopra i canali, e l'ultimo premuto resta segnato. Un
  preset può premere un'entità che c'è già in Home Assistant (una scena, uno
  script, un tasto, un telecomando col suo comando), oppure si scrive
  direttamente nel Config, senza scene: «Prendi i livelli di adesso» legge
  dove sta ogni cursore della pagina e com'è ogni muto, poi si ritoccano a
  mano, canale per canale; il tasto li rimette così. Nel Config del pannello,
  sotto il volume totale; fino a otto. E si salva anche dal tablet: tenendo
  il dito su un preset, il pannello chiede conferma e ci scrive i livelli e i
  muti di adesso (il tocco resta il richiamo); se il pannello ha il blocco,
  prima chiede il suo codice.
- **Pannello a muro, mixer: i led del segnale.** Il «Livello letto» accanto
  al cursore era una striscia sottile: ora è la scala di led dei banchi, dieci
  verdi, quattro gialli e due rossi, anche sul volume totale. Segue il suo
  sensore a ogni lettura senza ridisegnare la pagina, anche mentre si trascina
  un cursore: va veloce quanto Home Assistant pubblica il sensore.
- **Diagnosi dei pannelli: «a schermo» dice il vero.** Nel cambio di pagina e
  nel risveglio il tempo «a schermo» si portava dietro i quattro decimi di
  silenzio che la misura aspetta per essere sicura: si leggeva mezzo secondo
  dove la pagina era arrivata in un decimo. Ora è il secondo fotogramma dopo
  l'ultima modifica, e accanto c'è il primo fotogramma dopo il tocco.

## 2.0.41

- **Pannello a muro: «Pagine tenute pronte», per i pannelli lenti.** «Continua
  a essere lento anche nel cambio scheda, e nella scheda clima tra caldo e
  freddo», e nel togliersi dal riposo, da un pannello da quattro pollici. A
  ogni ritorno la pagina si rifaceva da capo: i suoi pezzi, i loro stili, la
  loro impaginazione — ed è lì che quel pannello passa il tempo, più che nel
  disegnare. Con l'interruttore acceso ogni pagina aperta resta pronta dietro
  le altre, già impaginata: tornarci dal riposo, da un'altra scheda, o nel
  Clima fra caldo e freddo, la mostra e ne aggiorna solo i valori cambiati nel
  frattempo. Al banco, con il processore rallentato sei volte, il lavoro della
  pagina scende di quattro decimi al risveglio (da 280 a 165 ms) e sulle Luci
  (da 250 a 155), di sei sul Clima (da 245 a 98), di tre nel Clima tornando
  al freddo (da 141 a 98); passare al caldo era già leggero, e resta uguale.
  Quanto valga sul pannello vero lo dice la diagnosi, rifatta dopo averlo
  acceso. Quello che è vivo non si tiene: il riposo, le pagine con una
  telecamera e le finestre aperte si rifanno come sempre, e niente gira dietro
  la pagina che si guarda. La prima apertura di ogni pagina dopo un riavvio
  non guadagna niente. **È spento di serie**, perché cambia come il pannello tiene
  le pagine: si accende un pannello alla volta in Config → Plancia a muro →
  «Altre impostazioni» → «Pagine tenute pronte», e le pagine restano identiche
  a prima, pezzo per pezzo.

## 2.0.40

- **Aggiungere una seconda auto da un'integrazione non riscrive più quella
  aperta.** «Mi sballa i campi già compilati dell'auto», da chi stava
  configurando la seconda vettura. Il tasto dice «Aggiungi da
  un'integrazione», ma con un'auto aperta con la matita il dispositivo scelto
  si versava dentro quella, senza chiedere: batteria, autonomia e chilometri
  della prima diventavano quelli della seconda. Ora, quando il dispositivo ha
  un altro nome e cambierebbe caselle già compilate con entità che in Home
  Assistant esistono ancora, l'anteprima lo dice — quale auto, quali caselle
  — e chiede: «È un'altra auto: aggiungila come nuova» (la risposta già
  scelta) oppure «È la stessa auto: aggiorna quella aperta». Se un'altra auto
  porta già il nome del dispositivo, «un'altra auto» è quella: si aggiorna
  lei e non nasce un doppione. Chi ricollega la
  stessa auto dopo aver cambiato integrazione non si sente chiedere niente:
  le entità di prima non ci sono più, e va come è sempre andato, foto
  comprese.
- **Lo storico delle ricariche dice cosa gli serve, e dove si mette.** Al
  posto di «scegli l'energia della wallbox nella scheda Auto del config» —
  che non diceva né quale dato né quale riga — c'è: serve l'energia erogata
  dalla colonnina, in kWh (la potenza non basta), e si sceglie nel Config, in
  «Auto e viaggi», alla riga «Energia wallbox oggi (kWh)».
- **Nell'anteprima dell'auto, autonomia e chilometri hanno un nome.** Erano
  le uniche due caselle scritte col riferimento interno (`dm.ev_autonomia`,
  `dm.ev_odometro`).

## 2.0.39

- **Il pannello a muro lavora molto meno mentre riposa, e si sveglia più
  libero.** Dalla diagnosi di un pannello a riposo sulle foto, con la neve
  sopra: due core su quattro occupati, per un pannello che dorme — e chi lo
  toccava trovava il processore già impegnato. Tre cose: sotto il pannello non
  resta più la tela (vuota, ma grande quanto lo schermo) della neve della
  plancia, che veniva ricopiata a ogni fotogramma; sui pannelli con la plancia
  leggera la neve del riposo va a otto fotogrammi al secondo invece di
  quindici (cade ancora, più piano di scatti); e le foto della cornice fanno
  il viaggio dalla casa una volta sola. Al banco, col processore rallentato,
  il lavoro della pagina a riposo scende del 42% e quello di chi compone lo
  schermo del 45%.
- **Le foto della cornice restano sul pannello.** In memoria ne stavano
  quattro: con più foto, ogni cambio era un altro viaggio dalla casa (mezzo
  megabyte, da rimettere insieme sul pannello) e in quei secondi il pannello
  rispondeva tardi. Adesso ogni foto, letta una volta, resta sul dispositivo
  che fa da cornice; quando la togli dalla casa sparisce anche da lì.
- **La diagnosi del pannello misura anche il risveglio.** In «Il cambio di
  pagina» ci sono due righe nuove, «il risveglio dal riposo»: quanto passa dal
  tocco alla pagina a schermo, sul pannello vero.

## 2.0.38

- **La foto dell'auto caricata dal blocco «Immagine» non si perde più.** Si
  sceglieva il file e non succedeva nulla: se la scheda dell'auto si
  ridisegnava mentre la finestra dei file era aperta, o mentre la foto
  partiva, la foto arrivava nell'add-on ma non finiva sull'auto, senza
  nessun messaggio. Ora arriva lo stesso. Vale per tutti i blocchi
  «Immagine»: i riquadri dei dispositivi e delle card, non solo l'auto.
- **La Home spenta non compare mai, nemmeno la prima volta.** Su un
  telefono che apre la plancia per la prima volta la configurazione arriva
  da casa dopo l'avvio, e fino a quel momento si vedeva la Home di serie:
  chi doveva vedere solo la Sicurezza vedeva la Home. Ora la Home resta
  coperta finché non si sa se è spenta, e se lo è si apre direttamente la
  prima sezione. Vale anche quando alla Home si torna per un'altra strada:
  una scorciatoia, il ritorno automatico. Chi ha la Home accesa non vede
  differenze.

## 2.0.37

- **Alexa dice l'avviso una volta, come il telefono.** Con le finestre aperte
  e la pioggia in arrivo gli Echo ripetevano «Tra 30 min piove» ogni quarto
  d'ora, finché non smetteva: il telefono lo riceveva una volta sola ogni due
  ore, gli Echo a ogni controllo della previsione. Ora ogni avviso rispetta
  sugli Echo la stessa pausa che ha sul telefono: la pioggia, il frigo
  aperto, una porta rimasta aperta, e le notifiche personalizzate col loro
  «non ripetere».

## 2.0.36

- **Le foto caricate si vedono anche dentro Home Assistant.** Caricando una
  foto dal computer o dal telefono — la foto dell'auto, quella col cavo
  staccato, l'immagine di un riquadro — compariva «La foto è salvata, ma il
  browser non riesce ad aprirla», e la foto restava vuota. Succedeva solo
  aprendo la plancia da Home Assistant: nell'app GdAHome si vedeva. Le foto
  già caricate tornano a vedersi da sole, senza ricaricarle.
- **I prezzi dei distributori si vedono davvero.** Accesi dal Config non
  comparivano da nessuna parte: la pagina Auto li teneva nascosti sotto di sé.
  Ora stanno in fondo alla pagina Auto, sotto le linguette.
- **Prezzi dei distributori: si sceglie con quali auto.** Chi ha più di
  un'auto trova nel Config, scheda Auto, «Prezzi dei distributori», la voce
  «Mostra con queste auto»: per esempio solo con quella a gasolio e non con
  l'elettrica. Di serie si vedono con tutte.

## 2.0.35

- **Prezzi dei distributori nella pagina Auto.** I distributori vicino alle
  tue zone, dal meno caro: benzina, gasolio, GPL o metano, col prezzo self
  o servito, la distanza e la mappa al tocco. Si accende dal Config, scheda
  Auto, «Prezzi dei distributori»: lì si scelgono il carburante, quanto
  lontano cercare e le zone di Home Assistant (casa, lavoro…). Solo in
  Italia: sono i prezzi che i gestori comunicano al Ministero. La casa
  scarica l'elenco di tutta Italia e cerca da sé: a nessuno dice dove sei.
  Di serie è spento.
- **La foto dell'auto caricata dal telefono si vede.** Scegliendo «Dal
  dispositivo» la foto veniva salvata ma restava il riquadro vuoto: la
  plancia la cercava nel posto sbagliato. Vale anche per le foto delle
  persone e degli animali caricate allo stesso modo. Chi l'aveva già
  caricata la rivede senza rifare niente.

## 2.0.34

- **Le altre plance di Home Assistant tornano a scorrere.** Dopo aver
  aperto GdAHome dal telefono, le altre plance di Home Assistant restavano
  ferme finché non si ricaricava la pagina: uscendo, GdAHome toglieva il
  blocco dello scorrimento e un attimo dopo lo rimetteva. Succedeva su
  iPhone e su Android, e la correzione della 2.0.32 non era bastata. Adesso
  chi lascia GdAHome ritrova le altre plance come le aveva lasciate.

## 2.0.33

- **Assistente di casa: capisce più cose.** Le luci si regolano («luce sala
  al 30%», «più luce», «metti la lampada rossa», «luce calda»), la musica e
  la TV pure («alza il volume», «pausa», «prossima canzone»). Si avviano
  scene e script, si fermano e si riattivano le automazioni, si manda il
  robot («avvia il robot», «torna alla base»). Senza il nome, l'assistente
  mostra l'elenco da toccare.
- **Assistente di casa: com'è la casa, in una frase.** «Com'è la casa?» e
  «cosa è acceso?» dicono chi c'è, quanti gradi, cosa è acceso o aperto.
  «Buonanotte» e «sto uscendo» dicono cosa resta acceso e propongono di
  spegnerlo.
- **Assistente di casa: più tasti, meno scrivere.** Sopra la casella c'è una
  fila di comandi rapidi, fatta sulla casa. Sotto «Fatto» restano i tasti
  che servono dopo: i livelli della luce, il volume, «Riaccendi», «Ferma»
  per la tapparella. Niente parte senza il «Sì», come prima.
- **Luci: l'entità accanto a ogni luce.** Nel Config, su una luce, si può
  scegliere l'automazione (o l'interruttore, lo script, la scena) che la
  comanda. Sulla tessera della luce compare una pastiglia col suo stato: un
  tocco la ferma o la riattiva, senza cercarla altrove.

## 2.0.32

- **Config · Clima: il condizionatore aggiunto resta.** Scelta l'entità e
  premuto «Salva» in fondo alla pagina, la riga nuova andava persa e la
  pagina tornava com'era. Adesso «Salva» salva anche la riga che si sta
  scrivendo.
- **iPhone: uscendo da GdAHome le altre plance scorrono.** Dopo aver aperto
  GdAHome nell'app di Home Assistant, le altre plance restavano bloccate
  finché non si chiudeva l'app. La plancia a tutto schermo lasciava sulla
  pagina un blocco che non era suo. Adesso uscendo lo toglie.
- **Posta: un riavvio di Home Assistant non è posta in arrivo.** A ogni
  riavvio il sensore della cassetta rinasce, e la plancia lo leggeva come
  una lettera appena arrivata. Adesso un sensore rinato col riavvio non
  conta.
- **Dispositivi: un clima si accende e si spegne dal suo foglio.** Una
  stufetta o un termostato avevano solo il valore, senza interruttore.
  Adesso nel foglio del dispositivo ci sono i gradi e, accanto,
  l'interruttore.
- **Sicurezza: con un'anomalia la tessera della Home diventa ambra.** I
  testi della sicurezza stavano già nella tessera, ma la tessera restava
  del suo colore, e sul telefono la tessera compatta la scritta non la
  mostra. Adesso un'anomalia colora la tessera e la mette fra quelle che
  chiedono attenzione. Il rosso resta dell'allarme.
- **Feste: il conto alla rovescia sul telefono è un tabellone.** Sul
  telefono la pillola finiva a cavallo del bordo della testata. Adesso ha
  una riga sua, con l'anno e le caselle di giorni, ore e minuti. Sul
  computer resta la pillola.

## 2.0.31

- **Telecamere: il tasto «Parla» c'è anche col video in WebRTC.** Su una
  telecamera con il canale di ritorno il tasto compariva solo quando il
  video ripiegava: se partiva subito in WebRTC, per la strada già nota, il
  tasto non veniva messo. Adesso c'è in tutti e due i casi.

## 2.0.30

- **Telecamere: il WebRTC anche da fuori casa.** Da fuori casa le telecamere
  di Frigate finivano tutte in MJPEG: la trattativa riusciva e il video non
  arrivava. La plancia diceva a go2rtc dove trovarla solo dopo la richiesta,
  e l'integrazione di Frigate quei messaggi li scarta. Adesso gli indirizzi
  viaggiano dentro la richiesta, e go2rtc si collega lui verso chi guarda:
  nella maggior parte dei casi non serve più la porta 8555 aperta sul
  router. L'attesa in più è al massimo di un secondo.
- **Telecamere: dopo un ripiego il WebRTC si riprova.** Una telecamera
  finita una volta in MJPEG ci restava per una settimana, perché ogni
  apertura rinnovava il ricordo. Adesso un ripiego vale mezz'ora, poi si
  riprova la strada migliore.
- **Feste al muro: la neve non si ferma più.** Su un pannello lento la neve
  si fermava per cinque minuti. Adesso cade piano, e ogni tanto riprova il
  passo di prima.

## 2.0.29

- **Telecamere: si può parlare.** Nella scheda di una telecamera c'è la
  casella «Si può parlare (audio di ritorno)», spenta di serie. Accesa, il
  popup della telecamera ha il tasto «Parla»: apre il microfono del telefono
  o del computer e manda la voce alla telecamera per la stessa strada del
  video, go2rtc diretto o il WebRTC di Home Assistant. Se la voce non può
  partire il tasto dice perché: manca HTTPS, il microfono è negato, o la
  telecamera non la accetta. Serve una telecamera con l'audio di ritorno e,
  in go2rtc, una sorgente che lo porti: per una Tapo la riga `tapo://`
  accanto a quella `ffmpeg:`.
- **Antifurto: la notifica sola ha il nome giusto.** Con la stessa centrale
  vista due volte la notifica arrivava già una sola, ma col nome della prima
  delle due che cambiava, a volte quello scritto alla buona, senza
  apostrofo. Adesso dice il nome scritto per intero.

## 2.0.28

- **Antifurto: una notifica sola anche con la centrale vista due volte.**
  Disinserendo arrivavano due «Disinserito» alla stessa ora, uno con il nome
  della casa scritto in un modo e uno scritto in un altro: la stessa centrale
  in due entità di Home Assistant (due integrazioni, o la stessa aggiunta due
  volte). Adesso due centrali con lo stesso nome, a parte maiuscole,
  apostrofi e spazi, che cambiano nello stesso modo entro due minuti fanno
  una notifica sola. Due centrali con nomi diversi, come la casa e il garage,
  restano due notifiche.
- **Antifurto: il disinserimento dice che cosa si è tolto.** «Disinserito»
  adesso dice anche com'era inserito prima — «era Notte», «era Totale» — e,
  per una centrale che li elenca come la Tecnoalarm, i programmi che erano
  inseriti.
- **Mini PC: il puntino sulla scala dei colori segue la temperatura.** Il
  puntino si fermava troppo in basso: a 59 °C stava a un terzo della scala,
  fra i colori freddi, invece che a metà. Adesso sta dove sta l'arco del
  termometro accanto, sulla stessa scala da 20 a 100 °C.
- **Radar: la mappa va avanti di tre ore.** Il radar si fermava all'ora
  attuale: RainViewer la sua previsione non la pubblica più, e la mappa
  mostrava solo l'ultima ora misurata. Adesso, dopo l'adesso, la mappa
  continua per sei fotogrammi, uno ogni mezz'ora fino a tre ore, con la
  pioggia prevista da Open-Meteo sulla zona che si guarda, negli stessi
  colori del radar. L'ora in alto lo dice: «12:30 · previsione». Si chiede
  al più ogni mezz'ora e solo mentre il radar si vede; con l'animazione
  spenta resta l'adesso, come prima.
- **Mini PC: di notte il mini video aspetta che la casa dorma.** Di notte la
  notifica del movimento parte solo quando sveglia la casa che dormiva:
  niente luci e niente movimento da venti minuti. Eppure dalle 22, per avere
  pronti i cinque secondi «prima», l'add-on chiedeva un'istantanea al
  secondo a ogni telecamera anche con la casa sveglia, e di nuovo per venti
  minuti ogni volta che qualcuno si alzava: lavoro per Home Assistant e per
  Frigate per un video che non poteva partire. Adesso il «prima» comincia
  due minuti prima che la casa conti come addormentata, e c'è già quando
  arriva il movimento che la sveglia. Con la casa vuota, o per chi vuole il
  movimento sempre, non cambia niente.
- **Pannello a muro: più svelto, anche a riposo.** Dalla diagnosi di un
  NSPanel a riposo sulle foto: la neve delle feste chiedeva quindici
  fotogrammi al secondo, ne arrivavano quattro e mezzo, e il pannello restava
  occupato tutto il tempo a comporli, tanto da rispondere lento al tocco.
  Adesso la neve ha uno strato suo, e a ogni fiocco non si ridipingono più
  la foto e l'ora che le stanno sotto; sui pannelli con lo schermo fitto si
  disegna con metà dei pixel; e conta i fotogrammi che arrivano davvero: se
  sono meno della metà rallenta, e se il pannello non ne regge nemmeno sei
  al secondo il fiocco resta fermo e si riprova dopo cinque minuti. Sui pannelli che ce la fanno cade come prima. E ogni
  aggiornamento di Home Assistant costa al muro quasi la metà: orologio,
  numeri e luci delle feste non si ricalcolano più a ogni ridisegno, e la
  misura dello schermo e la posizione della scheda si leggono solo quando
  cambiano.

## 2.0.27

- **Notifiche: la sicurezza passa anche nelle ore di silenzio.** Il
  disinserimento dell'antifurto alle sei di mattina non arrivava: era dentro
  le ore di silenzio di serie (dalle 23 alle 7), che lasciavano passare solo
  le urgenti. Adesso passano sempre inserimenti e disinserimenti, uscite,
  aperture e movimento; il silenzio tiene zitte solo le cose trascurabili —
  elettrodomestici, frigo, pioggia, chi arriva, i suggerimenti, il riepilogo.
- **Mini PC: niente più CPU alta tutta la notte col mini video del
  movimento.** Dalle 22 alle 6, per avere pronti i cinque secondi «prima» di
  un movimento, l'add-on chiedeva due istantanee al secondo a ogni
  telecamera, e la CPU saliva di sei punti fino al mattino. Adesso si tengono
  in memoria solo le telecamere vicine a un sensore di movimento (le altre un
  mini video non lo avrebbero mai), e in attesa basta un'istantanea al
  secondo; il «dopo» resta a due al secondo. E alle telecamere di Frigate
  l'istantanea si chiede già piccola: prima Frigate la codificava ogni volta
  a grandezza piena (anche 4K), e l'add-on poi la rimpiccioliva, con la CPU
  di Frigate e di Home Assistant alta tutta la notte.
- **Antifurto: niente più notifiche doppie inserendo e disinserendo.** La
  centrale Tecnoalarm inserisce i programmi uno alla volta, e fra il primo e
  l'ultimo per qualche secondo risulta «personalizzato»: arrivavano
  «Inserito personalizzato» e poi «Inserito notte», o «personalizzato» e poi
  «Disinserito». Adesso quello stato di passaggio si dice solo se resta
  (almeno 45 secondi), e uno stato uguale all'ultimo detto non si ripete.
- **Radar meteo: le prossime tre ore, non solo quelle passate.** Il radar
  mostra dov'è piovuto fino ad adesso, e la previsione dei suoi fotogrammi
  non c'è più. Sotto la mappa adesso c'è «Prossime 3 ore»: una frase
  («Pioggia moderata dalle 11:15 alle 12:45», «Niente pioggia in arrivo») e
  dodici colonne, una per quarto d'ora, dalla previsione di Open-Meteo per
  il punto di casa. Si aggiorna ogni quarto d'ora mentre il radar si guarda,
  e compare solo con il servizio di mappe scelto nel Config: chi usa una
  camera di Home Assistant come radar non manda niente fuori casa.
- **Pannello a muro: i termosifoni spenti dal telefono risultano spenti
  anche lì.** Il pannello guardava solo la modalità del termostato. Ma un
  termostato senza lo spento (un Netatmo, certe valvole) l'app lo spegne in
  antigelo, e la modalità resta «riscaldamento»; un'unità con la presa e la
  soglia in watt la dicono i watt. Sul telefono risultava spenta, sul
  pannello accesa. Adesso il pannello la legge allo stesso modo, e dal suo
  tasto la spegne in antigelo e la riaccende col programma, come l'app. Lo
  stesso nel popup «Clima rapido» del telefono: il termosifone in antigelo
  risultava acceso, e toccarlo lo rimetteva in antigelo invece di accenderlo.

## 2.0.26

- **Pannello a muro: le «Altre letture» col loro nome, e le finestre contate
  come finestre.** Un contatto senza nome in Home Assistant compariva
  sull'Ingresso col suo codice, `binary_sensor.…`, e non c'era modo di
  rinominarlo. E una finestra che l'integrazione chiama «porta» finiva in
  «Porte aperte». Adesso nel Config del muro, sotto ogni lettura, ci sono il
  nome da mostrare e «Porta / Finestra». Lasciati vuoti, valgono il nome e il
  tipo scritti nella scheda Varchi della plancia.

## 2.0.25

- **Pannello a muro: le aree della plancia di origine anche quando è grande.**
  Con «Prende le cose da» sulla plancia principale, nel Config del muro e
  sul muro comparivano le aree della plancia del muro stessa. Il muro leggeva
  la principale scaricandone tutta la configurazione, foto comprese, e su una
  casa vera non arrivava in tempo. Adesso il ponte gli manda solo quello che
  il muro mostra, anche per una plancia appena scelta e non ancora salvata.
- **Antifurto Tecnoalarm: una notifica sola quando si inserisce.** Inserendo
  «Notte», a mano o con la Notte automatica, arrivavano due notifiche: «Inserito
  totale» e poi «Inserito notte». Erano due entità della stessa centrale: la
  centrale intera, in «notte», e il programma inserito, che da solo per Home
  Assistant è «totale». Adesso, se c'è la centrale, inserimenti, disinserimenti
  e «Stai entrando» li dice solo lei. L'antifurto che suona si dice sempre.

## 2.0.24

- **Pannello a muro: dal menu dell'app si aprono Automazioni, Dispositivi e
  Aiutanti.** Su un tablet con la plancia a muro, toccare «Automazioni» nel
  menu dell'app non faceva niente: la pagina si apriva sotto il pannello, dove
  non si vede, e restava il pannello. Adesso il pannello si fa da parte finché
  la pagina è aperta e torna appena la si lascia, con «Plancia» dal menu o con
  «← Home» dalla pagina.
- **La plancia si aggiorna da sola.** Un tablet a muro resta acceso per giorni,
  e dopo un aggiornamento dell'add-on continuava a mostrare la plancia di
  prima finché qualcuno non chiudeva l'app. Adesso, quando l'add-on riparte, la
  plancia se ne accorge e passa alla versione nuova da sola: col pannello a
  riposo, o dopo due minuti che nessuno tocca lo schermo, e mai con il Config,
  una telecamera, il citofono o un'altra finestra aperta.
- **Pannello a muro: le aree dell'antifurto si scelgono con le spunte.** Nel
  Config del muro, pagina Ingresso, «Partizioni dell'antifurto» non chiede più
  di cercare le entità una per una: mostra le aree della sezione Sicurezza col
  loro nome, tutte spuntate di serie. Togliendo una spunta l'area esce dal muro;
  un'area nuova aggiunta in Sicurezza arriva da sola. Una scelta fatta prima
  si vede com'era, con le aree rimaste fuori senza spunta.
- **Pannello a muro: i nomi delle aree d'allarme seguono il Config.**
  Rinominata un'area nella Sicurezza, sul muro restava il nome di prima: il
  pannello preferiva la copia dei nomi che teneva in memoria, che la sua pagina
  leggera non aggiorna mai. Adesso vince il nome della plancia da cui il muro
  prende i dati; quello del pannello resta solo per le aree che lì non hanno un
  nome.

## 2.0.23

- **Sicurezza: le zone escluse si vedono.** Una zona della centrale esclusa
  (dal tastierino o dall'interruttore dell'integrazione Tecnoalarm) diceva
  solo «In quiete». Adesso la sua tessera ha il lucchetto «Escluso» e il bordo
  ambra, come già gli ingressi esclusi, e conta nel bollino «esclusi» in alto.
- **Colpo d'occhio: le finestre al centro anche sul telefono.** Antifurto,
  telecamere, cancello, energia e tutte le altre finestre salivano dal basso
  come un foglio. Adesso stanno al centro dello schermo, con un margine ai lati
  e gli angoli tondi, fra l'orologio in alto e i tasti di Android in basso.

## 2.0.22

- **Notte automatica dell'antifurto.** Nel Config, Sicurezza → «Cosa fa la
  casa», c'è «Notte automatica», spenta di serie. Si scelgono la centrale,
  l'ora della sera, l'ora del mattino e i minuti. La sera, se l'antifurto è
  disinserito, GdAHome mette la Notte; se c'è il Totale non fa niente. Se di
  notte il Totale viene tolto e l'antifurto resta disinserito per i minuti
  scelti, rimette la Notte. La mattina toglie la Notte e il Totale resta
  com'è. Se la Notte non si inserisce (una finestra aperta) arriva un avviso
  sul telefono. Lo fa l'add-on, anche a pagine chiuse. Il codice della
  centrale, se serve, resta solo nell'add-on e lo scrive solo chi amministra.
- **Tecnoalarm più svelta e senza buchi.** Se una lettura della centrale non
  va (occupata con l'app o con la tastiera), si riprova subito; se nemmeno
  così, i sensori tengono l'ultimo stato e si riprova dopo 2 secondi, invece
  di diventare tutti «non disponibili». Le letture possono scendere fino a
  ogni 2 secondi (sotto i 5 conviene tenere aperta la connessione). Nella
  diagnostica ci sono i tempi delle letture e l'ultimo errore.

- **Pannello a muro: i nomi delle aree d'allarme.** I nomi dati alle aree
  nel Config, Sicurezza → «Le tue aree d'allarme», ora arrivano sul pannello
  a muro, anche quello dell'area «in pagina adesso», che si perdeva. Vale
  anche se le aree si rinominano nel Config aperto sul pannello stesso.
  Senza un nome nel Config, il pannello toglie dal nome di Home Assistant il
  pezzo che tutte le aree hanno uguale davanti (il nome del dispositivo):
  si legge «M. FINESTRE» invece di «Direct Panel htt…» per tutte e tre.

## 2.0.21

- **L'integrazione GdANav arriva con l'add-on.** Nel Config, scheda «Auto e
  viaggi», sotto «Collega evcc», c'è «Aggiungi l'integrazione GdANav»:
  GdAHome la mette in Home Assistant, chiede il riavvio e poi apre la
  procedura per collegare l'auto, senza passare da HACS. È la stessa GdANav
  dell'app GdAHome, presa dallo stesso punto: app e casa camminano insieme.
- **Si aggiorna da sola.** A ogni nuova versione dell'add-on l'integrazione
  messa da GdAHome viene rinfrescata; quella installata a mano o da HACS
  non viene toccata.

## 2.0.20

- **Config nell'app Android: «Salva sezione» sopra i tasti del telefono.**
  Il piede con «Salva» e «Annulla», la pagina d'inizio e l'elenco delle
  schede si alzano di quanto occupa la barra di Android, invece di finirci
  sotto.
- **Immagini dei riquadri: ogni voce col suo segno.** Le luci mostrano 💡,
  i clima 🌡️, le telecamere 📹 e così via, al posto della cornice 🖼️ uguale
  per tutte; le stanze mostrano il loro disegno anche nell'app, dove prima
  il quadratino restava vuoto.
- **Nomi delle caselle interi.** Nelle righe con stanza ed entità (Auto,
  Energia…) il nome della casella sta su una riga sua e non viene più
  tagliato dall'elenco delle stanze.

## 2.0.19

- **Config: niente più pezzi storti.** Passate tutte le schede, sul
  telefono e sul computer, e sistemato quello che si vedeva male. Il modo
  di funzionare e quello che si salva non cambiano.
- **Le levette hanno tutte la stessa misura.** Niente più pallino bianco
  sopra i nomi (Mini PC › «Da quali integrazioni») né levette schiacciate.
- **«Modifica» ed «Elimina» al loro posto.** «🗑 Elimina» non resta più da
  solo fra il nome della casella e l'entità scelta, e nelle righe del Mini PC
  e delle Sezioni mie non ci sono più due tasti per cancellare la stessa cosa.
- **Gli id stanno su una riga.** `sensor.qualcosa_di_lungo` finisce coi
  puntini invece di andare a capo a metà parola; i nomi arrivano fino a due
  righe. La stanza scelta nell'elenco si legge intera.
- **Mini PC:** la testata torna in cima alla pagina, le righe dei parametri
  hanno icona, nome e scelta in ordine.
- **Prese:** «Si vede nella plancia» in testa come nelle altre sezioni, al
  posto della vecchia fascia verde.
- **«Nel widget» si legge.** Nelle righe di Prese, Luci, Clima e simili la
  levetta ha la sua scritta e sta sotto il nome.
- **Azioni e Widget sul telefono:** i tasti ▲ ▼ ✏️ 🗑 non coprono più il
  nome; la scelta «Cosa mostra» del widget Clima non finisce sopra il resto.
- **Tornando a «Tutte le sezioni» da «Giardino e acqua»** la sezione non
  resta più sotto le carte con «Salva sezione» sopra.
- **Il resto:** le frecce e le matite non sono più rosa come «Elimina», i
  riquadri dello «Scattato» e della Salute sono allineati, le icone delle
  stanze si vedono come disegno e non come testo (`mdi:sofa`), i campi
  dell'ora non tagliano più i numeri.

## 2.0.18

- **Il Config nuovo è il Config.** Parte da solo, senza interruttore: chi
  apre il Config trova la pagina con le sezioni divise in aree, e il
  Config di prima non c'è più (via anche «🧭 Config nuovo» da Impostazioni
  e «Torna al Config di prima»). I campi, i salvataggi e le schede sono gli
  stessi: una prova passa tutte le schede, scrive, salva e rilegge.
- **Sul computer prende tutta la pagina.** Niente più carta stretta in
  mezzo allo schermo che scorre tutta insieme, con la ricerca che ci passa
  sopra: in alto il nome e la ricerca restano fermi, sotto la colonna delle
  sezioni e la sezione scorrono ognuna per conto suo, e «Salva sezione»
  resta sempre in fondo. Sul telefono non cambia niente.
- **Salute: una persona sola, non due.** Le misure mandate dall'app e quelle
  dell'app di Home Assistant dello stesso telefono si uniscono anche quando
  il nome del telefono non porta quello della persona: le lega l'utente di
  Home Assistant. Senza un nome scritto nell'app vale quello dell'utente, non
  più «GdAHome»; e due persone a cui nel Config dai lo stesso nome diventano
  una.
- **Dispositivi: l'interruttore segue la luce.** Toccato, accende o spegne
  quello che vedi e cambia subito; e segue anche quello che si accende o si
  spegne altrove, senza riaprire la pagina.
- **Mini PC: il tasto «Riavvia».** Nel Config, Mini PC e server, due caselle
  nuove: «Riavvio Mini PC» e «Riavvio Raspberry o secondo apparecchio», dove
  scegli il pulsante o lo script che riavvia la macchina. La pagina del Mini
  PC mette il tasto in alto, chiede sempre conferma e poi resta «Riavvio in
  corso» per due minuti. Senza caselle compilate il tasto non c'è.

## 2.0.17

- **Config nuovo, da provare (spento di serie).** In Impostazioni ›
  Generali c'è «🧭 Config nuovo»: acceso, il Config si apre su una pagina
  con tutte le sezioni divise in otto aree, e ogni sezione è fatta allo
  stesso modo — in cima a cosa serve e se si vede nella plancia, poi i
  campi, in fondo «Salva». Vale solo sull'apparecchio dove lo accendi, e
  «Torna al Config di prima» lo spegne. Nel Config nuovo i campi si
  leggono meglio: titoli più grandi dei campi che raccolgono, interruttori
  tutti verdi e tutti a destra, un nome sopra i numeri di Piscina e
  Irrigazione, e in Irrigazione «Salva sezione» e «Programma attivo» non
  escono più deformati. Quello che scrivi nei campi è scuro e marcato, i
  suggerimenti restano più chiari, e «Scegli entità» si legge come un
  tasto. Cambia solo la veste: una prova passa tutte le schede col Config
  di prima e col nuovo, scrive gli stessi valori e controlla che si salvi
  la stessa identica cosa.
- **Luci: una sola tendina della stanza.** Una luce senza stanza ne
  mostrava due, «— Altre zone —» e «— Nessuna stanza —», che scrivevano in
  posti diversi. Ora resta solo quella della luce.
- **Diagnostica: le righe non sono entità.** «Lingua / variante» riceveva
  «Nel widget» e la tendina della stanza, come se fosse un sensore.
- **Salute: niente misure da chi rivede l'app.** Chi prova l'app per Apple
  o Google entra col codice della casa di prova, e il suo telefono mandava
  la sua Salute come quello di uno di casa: nella pagina Salute compariva
  una persona che in casa non c'è. Ora un telefono di prova non scrive
  niente in Home Assistant, e quello che aveva già scritto sparisce entro
  dieci minuti dall'aggiornamento.
- **Tecnoalarm: escludere una zona ora funziona anche con la TP42.** Prima
  di escludere (o reincludere) una zona si chiedeva la precedenza, e se la
  centrale la negava ci si fermava lì: la TP42 la nega sempre, e Home
  Assistant diceva «NAK al record 2319» senza aver mandato niente. Ora,
  come già per inserire e disinserire, l'esclusione si manda lo stesso e a
  un rifiuto si riprova una volta; se la centrale dice di no anche allora,
  l'errore dice quale zona e perché.
- **Sicurezza: il nome della centrale anche con una centrale sola.** Con
  una centrale sola il nome restava quello scritto quando l'hai collegata
  (per esempio il modello) e nel Config non c'era un posto per cambiarlo.
  Ora c'è la casella «Nome» sopra le zone della centrale: si salva con
  «Salva zone». Lasciata vuota, sopra le zone si legge la parte che i nomi
  delle zone hanno in comune in Home Assistant.
- **Config: la scheda Radio non blocca più la pagina.** Se Home Assistant
  non rispondeva alla richiesta delle radio (scollegato, o senza Radio
  Browser), la scheda la ripeteva senza fine e la pagina si bloccava. Ora
  la richiesta si fa una volta e la scheda dice perché le radio mancano;
  si riprova scegliendo un altro elenco o riaprendo il Config.

## 2.0.16

- **Tecnoalarm: il tastierino per disinserire.** Disinserendo dalla plancia
  ora si apre il tastierino e si scrive il codice configurato
  nell'integrazione, come sulla tastiera della centrale; per inserire non
  serve. Nelle opzioni dell'integrazione, «Quando chiedere il codice»:
  per disinserire (di serie), per inserire e disinserire, oppure mai.
- **Sicurezza: il nome della centrale lo scegli tu.** Sopra le zone, al
  posto del nome che Home Assistant dà alla centrale (per esempio il
  modello), si legge quello scritto nel Config, alla voce «Nome» della
  centrale. Lasciato vuoto resta quello di prima.
- **Tecnoalarm: niente più avvisi per la precedenza negata.** Quando il
  comando va a buon fine, la precedenza negata non si scrive più nel
  registro come avviso. Se la centrale rifiuta il comando, il motivo resta
  nel messaggio e nella diagnostica.
- **Se cade internet: il tasto «Riavvia ora».** Nel riquadro della rete,
  nella pagina Mini PC, un tasto fa partire subito il giro di riavvio, senza
  aspettare che internet cada: si spengono il modem e i dispositivi scelti,
  si aspetta il tempo scelto, si riaccende tutto e il modem si ridice finché
  non è acceso. Chiede conferma prima di partire, e lo può usare solo chi
  amministra la casa.

## 2.0.15

- **Tecnoalarm: il comando parte anche se la centrale nega la precedenza.**
  Prima di inserire o disinserire, l'integrazione chiede alla centrale la
  precedenza, come fa l'app myTecnoalarm. Su una TP42 la centrale la negava
  sempre, senza segnalare niente, e l'antifurto non si inseriva mai da Home
  Assistant. Adesso, se la precedenza viene negata, il comando si manda lo
  stesso: se la centrale non ne ha bisogno si inserisce, se ne ha bisogno lo
  rifiuta lei e il messaggio lo dice.
- **Nella diagnostica, l'ultimo rifiuto.** Il file di diagnostica
  dell'integrazione Tecnoalarm scrive l'ultimo comando che la centrale ha
  rifiutato: quale passo, se il codice usato è il master, cosa segnalava la
  centrale. Senza codici né passphrase.
- **Colpo d'occhio: la luce a colori si regola.** Una luce che si può
  regolare ha in alto nel riquadro il segno dei cursori: apre la finestra con
  l'intensità (la barra e 10, 50, 100%) e, se la luce li sa fare, otto colori
  pronti, il selettore per tutti gli altri e i bianchi caldo, neutro e
  freddo. Il tocco sul riquadro accende e spegne come prima.

L'integrazione Tecnoalarm passa alla 0.3.2: **dopo l'aggiornamento riavvia
Home Assistant**.

## 2.0.14

- **Centrali antifurto: otto marche in più.** «Aggiungi centrale di un'altra
  marca», nel Config sotto «Centrale antifurto», ora conosce anche:
  **BTicino MyHOME** (dal gateway OpenWebNet, in rete di casa: si legge lo
  stato, ma inserire e disinserire no, perché la centrale non lo accetta dal
  gateway); **Paradox** (le pagine web del modulo IP100/IP150, solo col
  firmware del modulo sotto il 4); **Vimar By-alarm** (dal gateway SAIG, in
  rete di casa); **Lince** (Europlus e GR868 col modulo EuroNET, in rete di
  casa); **Urmet 1067** (la pagina web della centrale, in rete di casa);
  **AMC** (dal cloud dell'app AMC Plus); **El.Mo.** (dal cloud e-Connect o
  Metronet); **Ajax** (dal cloud di Ajax, con una chiave API che rilascia
  Ajax). Quelle dal cloud mandano utente e password al cloud del produttore,
  come la sua app. Sono tutte **in prova**: scritte sui protocolli pubblici
  o su progetti aperti e provate contro centrali finte, non ancora su
  centrali vere — chi ne ha una ci dica come va. Quello che ognuna sa fare
  dipende dalla centrale: alcune hanno solo «Fuori», alcune non dicono quale
  zona ha fermato l'inserimento.
- **La diagnostica non mostra più nessun segreto.** Il file di diagnostica
  dell'integrazione «GdAHome Antifurto» nascondeva codice, utente e
  password, ma non il PIN del modulo Comelit. Adesso nasconde da sé ogni
  campo segreto o identificativo di ogni marca. Se hai una Comelit e hai già
  condiviso quel file, conviene cambiare il PIN del modulo.
- **Se la centrale non si può usare, la procedura guidata lo dice.** Una
  centrale che risponde in un modo che l'integrazione non sa usare (per
  esempio un modulo Paradox col firmware nuovo) dà un messaggio suo, invece
  dell'errore generico.

- **Sull'iPhone la X del video a schermo intero si vede.** Aperto il video di
  una telecamera e premuto «Schermo intero», la X per tornare indietro stava
  sotto l'ora, nella fascia in alto del telefono: non si vedeva e non si
  riusciva a premere. Adesso scende sotto la fascia, e col telefono di
  traverso scansa la tacca.

- **Tecnoalarm: quando la centrale dice di no, si capisce perché.** Al posto
  di «La centrale ha rifiutato il comando: la centrale ha rifiutato la
  richiesta (NAK)», la centrale prima riprova da sola una volta (dice di no
  anche quando è occupata con la tastiera o con un'altra app), e se dice di
  no di nuovo il messaggio scrive il nome del programma e quello che la
  centrale segnala: una manomissione, un'anomalia, un guasto, la
  manutenzione, la corrente o la batteria. Se non segnala niente, dice cosa
  guardare sulla tastiera.
- **Se cade internet: la linea verso gli access point connessi è verde.**
  Nella stella, la linea che dallo switch va agli access point restava
  grigia anche con gli access point connessi, soprattutto dietro a uno
  switch senza indirizzo IP. Adesso, se dietro a uno switch almeno un
  dispositivo risponde, tutta la strada fino a lui è verde e coi puntini che
  corrono. Il cerchio dello switch resta com'è: di lui non si sa.

L'integrazione «GdAHome Antifurto» passa alla 0.2.0 e quella Tecnoalarm alla
0.3.1: **dopo l'aggiornamento riavvia Home Assistant** perché carichi le
versioni nuove.

## 2.0.13

- **Se cade internet: connesso o non connesso, dall'indirizzo.** La presa che
  comanda uno switch dice solo se gli dà corrente, non se lo switch è in rete.
  Adesso, dove hai scritto l'indirizzo IP, è la casa a guardare se il
  dispositivo risponde: un ping e una bussata alle porte più comuni, solo
  mentre hai la pagina Mini PC davanti. La stella scrive due righe: «Acceso» o
  «Spento», che è quello che dice la presa e che la casa comanda per
  riavviare, e sotto «Connesso» o «Non connesso», che è quello che risponde
  l'indirizzo. Un dispositivo acceso che non risponde diventa rosso. Per le
  diramazioni l'entità che dice se è connessa resta, ma è facoltativa: basta
  l'indirizzo. Senza indirizzo e senza entità non si inventa niente.
- **L'antifurto dice perché non si inserisce.** Con la centrale Tecnoalarm si
  premeva «Fuori» o «Notte» e non succedeva niente: la centrale aveva detto di
  no — una zona aperta, un codice che non comanda quel programma, la rete che
  non arriva — e quel no restava dentro Home Assistant. Adesso la plancia
  ascolta la risposta e la dice: quali zone sono aperte, oppure che cosa ha
  risposto la centrale, con «Riprova». Per le zone aperte c'è anche
  «Inserisci escludendole»: inserisce lo stesso lasciandole fuori, finché non
  disinserisci, e lo decidi tu volta per volta dopo aver letto quali sono.
  Vale per tutte le centrali, non solo Tecnoalarm: il motivo del rifiuto si
  legge sempre. **Dopo l'aggiornamento riavvia Home Assistant**: «Inserisci
  escludendole» sta nell'integrazione Tecnoalarm nuova (0.3.0), che Home
  Assistant carica al riavvio.
- **Centrali antifurto di altre marche: un'integrazione nostra.** Nel Config,
  sotto «Centrale antifurto», accanto alla Tecnoalarm c'è «Aggiungi centrale di
  un'altra marca»: l'add-on mette in Home Assistant la sua integrazione
  «GdAHome Antifurto», si riavvia una volta, e la procedura guidata chiede la
  marca e i dati della centrale. Da lì la centrale entra nella Sicurezza come
  la Tecnoalarm: stato, Fuori/Casa/Notte dove la centrale li ha, zone e
  ingressi, e il motivo quando dice di no. Le marche: **Elmax** (centrali con
  la scheda video IP, in rete di casa); **SATEL** (INTEGRA col modulo ETHM-1
  Plus, in rete di casa); **Comelit VEDO** (la pagina web della centrale, in
  rete di casa); **RISCO** (LightSYS e ProSYS Plus, in rete di casa); **Bentel
  Absoluta** (con la scheda di rete, in rete di casa); **Combivox** (Amica con
  Amicaweb o Smartweb, in rete di casa). Sono tutte **in prova**: scritte sui
  protocolli pubblici e provate contro centrali finte, non ancora su centrali
  vere — chi ne ha una ci dica come va. Chi non preme quel tasto non ha niente
  di nuovo in Home Assistant.
- **Ad antifurto spento le zone dicono «Movimento», non «In allarme».** Con
  la centrale disinserita un rivelatore che vede passare qualcuno non è un
  allarme: la tessera diventa azzurra e scrive «Movimento» (o «Aperta» per
  porte e finestre), e in testa «2 in movimento» al posto di «2 in allarme».
  Ad antifurto inserito resta rosso e «In allarme», come prima.
- **I rivelatori col nome che scegli tu.** Nel Config, sotto la centrale
  antifurto, «Nomi dei rivelatori» elenca tutte le zone e gli ingressi che la
  centrale ha trovato, ognuno con una casella: scrivi il nome che vuoi leggere,
  premi «Salva sezione», e la pagina Sicurezza usa quello. Lasciata vuota, la
  casella tiene il nome di Home Assistant, scritto in grigio. I nomi viaggiano
  con la plancia su tutti i dispositivi.
- **La procedura guidata sta al centro, e la tastiera non copre più i campi.**
  Il foglio dove si collega una centrale (Tecnoalarm o di un'altra marca) e
  dove si aggiunge un'integrazione sul telefono saliva dal basso, storto
  rispetto allo schermo, e la tastiera finiva sopra il campo in cui stavi
  scrivendo. Adesso è una finestra al centro, su telefono e su computer; quando
  la tastiera sale, la finestra si sposta nella parte di schermo che resta
  libera e il campo in cui scrivi resta in vista.
- **Sicurezza: senza centrale niente linguetta vuota.** Chi ha solo le
  telecamere apriva la Sicurezza sulla linguetta «Centrale antifurto», vuota,
  con le telecamere dietro l'altra. Le linguette adesso ci sono solo quando le
  cose sono due: senza centrale si vedono subito le telecamere.
- **Il Config è più ordinato: Sicurezza e Mini PC divisi in voci.** Sotto
  «Sicurezza» c'era tutto in fila, centrale e telecamere insieme, e sotto «Mini
  PC» il server, le macchine e «Se cade internet». Adesso nel menu a lato ci
  sono voci separate: «Centrale antifurto» e «Telecamere» per la Sicurezza;
  «MiniPC», «Macchine e container» e «Se cade internet» per il Mini PC. Ogni
  voce mostra solo le sue cose. Passando da una voce all'altra quello che hai
  scritto resta, e il «Salva» in fondo salva tutta la scheda come prima. La
  ricerca e la guida aprono da sole la voce giusta.
- **Report del clima: la caldaia dei giorni passati.** Nel mese le stanze
  avevano le loro ore, ma il grafico «Caldaia accesa» era a righe per tutti i
  giorni passati e contava solo oggi. La casa metteva da parte i giorni
  guardando solo le caldaie della «Gestione termica»: quella scritta
  nell'elenco dello «Stato termico», che la pagina mostra, restava fuori.
  Adesso le guarda tutte e due. I giorni già messi da parte senza la caldaia
  si rifanno da soli, una volta, finché la storia di Home Assistant li ha
  ancora (di serie dieci giorni): quelli più vecchi restano «senza dati»,
  perché nessuno li sa più. E la pagina, se a un giorno manca la caldaia, la
  chiede lei alla storia.

## 2.0.12

- **Se cade internet: le diramazioni della rete.** Nella stella della pagina
  Mini PC adesso c'è anche quello che sta dietro a uno switch o al modem:
  l'access point collegato allo switch dello studio, il ripetitore dietro
  l'access point. Nel Config del Mini PC, sotto i dispositivi da riavviare,
  «Aggiungi diramazione»: un nome, il tipo, a cosa è collegata e il suo
  indirizzo. Chi è collegato al modem sta sulla stella con gli altri; chi sta
  dietro a un dispositivo sta in colonna oltre lui, legato da una staffa. La
  casa non le riavvia: le mostra.
- **Se cade internet: connesso o non connesso.** A ogni diramazione si può
  dare l'entità che dice se risponde — un sensore dell'integrazione Ping, la
  presenza che il router tiene dei suoi dispositivi — e la stella scrive
  «Connesso», «Non connesso» o «Non risponde», col colore che lo dice prima
  delle parole. Senza entità non si inventa niente: resta il nome e
  l'indirizzo.
- **Se cade internet: l'indirizzo IP di ogni dispositivo.** Accanto al nome
  del modem, degli switch e degli altri dispositivi da riavviare c'è il campo
  dell'indirizzo, e la stella lo mostra sotto il nome. Si scrive a mano: la
  presa che comanda uno switch non sa che indirizzo ha lo switch. Per le
  diramazioni, se non lo scrivi, si usa quello che l'entità porta con sé.
- **Sicurezza in due linguette.** In alto «Centrale antifurto» e
  «Telecamere»: sotto la prima lo stato della centrale e i modi, le aree, le
  zone e gli ingressi, i modi della casa e il fumo; sotto la seconda solo il
  muro delle telecamere. La linguetta segna in rosso quante zone sono da
  guardare. La scelta resta su ogni schermo, e in «Sposta e nascondi» si vede
  tutto come prima.
- **Zone e ingressi, rifatti.** In alto un anello col giudizio — «Tutto
  tranquillo», «2 da guardare» — e i numeri; sotto una tessera per sensore
  col nome, il numero di zona della centrale, lo stato e da quanto. Chi va
  guardato viene prima e prende la riga intera, gli esclusi sono a righe
  ambra, e toccata una tessera apre le sue ultime 24 ore. Linguette Tutti,
  Zone, Ingressi.
- **Tecnoalarm: tutta la centrale nella Sicurezza.** Ogni zona della
  centrale si vede, anche quelle che dal nome non si capiscono (fumo, zone
  senza classe): prima restavano fuori. Nel Config della Sicurezza, accanto
  alla centrale collegata, «Tutte le zone nella Sicurezza» riprende le zone
  di una centrale già associata. E una finestra esclusa dal tastierino si
  vede esclusa.
- **Tecnoalarm: i tasti del Config si vedono.** «Tutte le zone nella
  Sicurezza» e «Riavvia Home Assistant» erano nascosti insieme ai tasti
  «Salva» del Config.

## 2.0.11

- **Se cade internet: la rete di casa a stella.** Nella pagina Mini PC il
  modem sta al centro, internet in cima e i dispositivi tutto intorno, ognuno
  nel suo cerchio: verde se è acceso, rosso se è spento, ambra se non
  risponde. Lungo i raggi corrono i puntini solo dove la rete passa. Sopra,
  la testa dice come sta la rete: «Internet c'è», «Internet assente», «La casa
  riavvia la rete».
- **Se cade internet: ogni dispositivo col disegno del suo tipo.** Modem,
  router, switch di rete, access point, ripetitore, NAS: il tipo si legge dal
  nome — «Switch della mansarda» è uno switch — e nel Config del Mini PC si può
  scegliere a mano.
- **Se cade internet: i nomi li scegli tu.** Nel Config, accanto alla presa
  del modem e a ogni dispositivo da riavviare, c'è il nome da mostrare:
  «Modem fibra», «Ripetitore di sopra». Dove non scrivi niente resta il nome
  che l'entità ha in Home Assistant.

## 2.0.10

- **Sicurezza: «Aggiungi centrale Tecnoalarm» dal Config.** Nella scheda
  Sicurezza del Config c'è un pulsante che collega una centrale Tecnoalarm
  della serie TP (TP42, TP888, TP440…) nella rete di casa, senza cloud. La
  prima volta GdAHome mette l'integrazione in Home Assistant e chiede un
  riavvio. Poi Home Assistant cerca da solo la centrale nella rete di casa e
  propone gli indirizzi che trova; se non la trova, l'indirizzo si scrive a
  mano. Servono la passphrase di rete (la stessa dell'app myTecnoalarm in
  modalità locale) e un codice utente. La centrale diventa quella della
  Sicurezza, con le sue zone e i suoi ingressi presi dai rilevatori; se una
  centrale c'era già, arriva accanto come area. Il riquadro dice come sta
  ogni centrale collegata: collegata, non risponde, in avvio, disattivata.
- **L'integrazione Tecnoalarm viaggia dentro l'add-on.** Inserisce e
  disinserisce i programmi, dà un rilevatore per ogni zona (aperta o chiusa,
  e se è esclusa), l'esclusione di ogni zona, i telecomandi della centrale, e
  lo stato della centrale: allarme, sabotaggio, rete, batteria, guasti e
  memorie d'allarme. La aggiunge solo chi amministra la casa, mai un ospite.
  Una cartella `tecnoalarm` messa da altri, per esempio da HACS, non si
  tocca; quella messa da GdAHome si aggiorna da sola quando arriva un add-on
  con una versione nuova, e Home Assistant la usa dal riavvio seguente.

## 2.0.9

- **Colpo d'occhio: i flussi dell'energia uguali a quelli della plancia.**
  Stessi cerchi, stessi anelli che si riempiono in proporzione, stesse scie
  che corrono solo dove passa energia, stessi caratteri e colori. Nei giorni
  e nei mesi la rete e la batteria dicono le due direzioni, con le frecce
  rosse e verdi di sempre.
- **Colpo d'occhio sul telefono: niente finisce sotto le fasce del
  telefono.** L'orologio e le icone in alto non coprono più la testata, anche
  a tutto schermo su un pieghevole aperto; l'ultimo riquadro non resta sotto i
  tasti di Android, e la pagina si scorre fino in fondo. Anche le finestre
  stanno fra le due fasce.
- **Colpo d'occhio: il video di una telecamera sta tutto nello schermo.** La
  finestra si misura sull'altezza che c'è: il video, «Schermo intero» e
  l'audio si vedono insieme senza scorrere, anche su un tablet sdraiato, un
  pieghevole aperto o un telefono girato.
- **Se cade internet: i dispositivi da riavviare si scelgono come le altre
  entità.** Il campo ha la sua etichetta con il nome, «Modifica» ed
  «Elimina», anche sul computer e dopo che la scheda si ridisegna da sola.
- **Se cade internet: lo stato di ogni dispositivo.** Nella sezione Mini PC
  ogni dispositivo messo nell'elenco ha la sua riga: che cosa gli succede
  (si spegne e si riaccende, si preme) e come sta adesso — acceso, spento,
  non risponde.

## 2.0.8

- **Colpo d'occhio rifatto: tutto lo schermo, senza barra.** La pagina unica
  non tiene più il posto per una barra che non ha e non lascia mezzo schermo
  vuoto. Su uno schermo sdraiato — computer, tablet, pannello a muro — il
  meteo sta di fianco, alto quanto lo schermo, con l'ora grande e i giorni che
  vengono; i riquadri riempiono il resto. Su un tablet in piedi si spartiscono
  l'altezza che avanza. Sul telefono l'energia dice i suoi quattro numeri senza
  aprire niente, e le finestre salgono dal basso. Un riquadro acceso si tinge
  del suo colore e porta un punto luminoso; la card del meteo prende il colore
  del cielo, e di notte si fa blu notte.
- **Colpo d'occhio: i flussi dell'energia come nella plancia principale.** Il
  sole in alto, la rete e la batteria ai lati, la casa in basso, con i tratti
  che corrono dove passa energia. Le linguette Istantanea, Giornaliera e
  Mensile cambiano i numeri senza rifare la finestra.
- **Colpo d'occhio: giornaliero e mensile dai contatori totali.** Nel Config
  dell'energia si possono indicare i contatori che crescono sempre —
  produzione, prelievo, immissione, carica e scarica della batteria: da lì
  escono i dati di oggi e del mese, per chi non ha i sensori giornalieri.
- **Colpo d'occhio: il cancello chiede conferma con una finestra della
  pagina**, non con quella del browser: il nome di cosa si apre e i due tasti
  grandi, «Annulla» e «Apri».
- **Telecamere: le tessere dal vivo non restano più blu scuro.** Su alcune
  telecamere l'immagine andava e veniva: il video partiva ma non dipingeva, e
  copriva la foto. Adesso il video sale sopra la foto solo quando dipinge
  davvero; fino ad allora resta la foto.
- **Config: l'antifurto sta solo nella scheda Sicurezza.** Nella scheda della
  Home comparivano i blocchi dell'antifurto scattato, dei tasti su misura, dei
  testi e dei modi: erano fuori posto, e adesso si trovano solo in Sicurezza.
- **Se cade internet: i dispositivi da riavviare si scelgono come le altre
  entità.** Al posto della casella di testo con gli id separati da virgole c'è
  una riga per ogni dispositivo, uguale a quella della presa del modem, con
  «Modifica» ed «Elimina»; «Aggiungi dispositivo» apre il selettore, che
  propone prese e pulsanti. Quelli già scelti restano.

## 2.0.7

- **Telecamere con go2rtc: il popup non resta più nero.** A chi aveva scritto
  l'indirizzo di go2rtc nell'add-on poteva capitare di aprire una telecamera e
  vedere un riquadro nero: go2rtc dà a chi guarda solo quello che il suo
  browser sa leggere, e di una telecamera che trasmette in H.265 a volte
  arrivava il solo audio. La plancia lo prendeva per un video partito. Adesso
  se ne accorge dalla risposta, passa subito alla strada di Home Assistant —
  com'era prima di accendere go2rtc — e quella telecamera non la riprova
  diretta a ogni apertura. Vale anche per le tessere dal vivo. Per averla
  dritta da go2rtc serve il suo flusso in H.264, che spesso è il secondo
  flusso della telecamera: la scheda delle Telecamere lo dice, e dice per
  quante.
- **Dove si accende go2rtc, detto dove lo si cerca.** Nella scheda delle
  Telecamere, accanto al nome del flusso, una riga dice se il video diretto
  da go2rtc è acceso e per quante telecamere, oppure che è spento e dove si
  accende: nella scheda dell'add-on, Configurazione → «Avanzate» →
  «Indirizzo di go2rtc», poi si riavvia l'add-on.
- **Sicurezza: quello che si configura si vede anche in Home.** Sui campi
  della scheda Sicurezza c'era un interruttore «Nel widget» che non faceva
  niente: la tessera Sicurezza della Home mostra sempre lo stato, i tasti su
  misura e i testi, e l'interruttore è stato tolto. La tessera adesso compare
  anche a chi ha configurato il solo «antifurto scattato», mentre suona, con
  scritto «Allarme!». E le frasi che vogliono dire «tutto a posto» si
  riconoscono anche in inglese, così sotto il meteo non resta scritto
  «Normal» come fosse un'anomalia.

## 2.0.6

- **La plancia può tornare alla Home da sola (#654).** In ⚙️ Impostazioni,
  sotto l'intestazione fissa, c'è «Torna alla Home da sola»: si sceglie dopo
  quanti minuti senza toccare lo schermo — 1, 2, 5, 10, 15 o 30 — e chi lascia
  il tablet sulle Luci o sull'Energia lo ritrova sulla Home. Nasce su «Mai» e
  vale solo sull'apparecchio dove la si accende: il tablet appeso sì, il
  telefono no. Non succede mentre è aperto il Config o una finestra, per
  esempio una telecamera, e sul pannello a muro, che ha già il suo riposo.
- **Energia: l'avviso giallo dello storico non compare più sopra i numeri
  buoni.** Bastava che Home Assistant non rispondesse in tempo a una sola
  delle domande — di solito quella dell'anno — perché l'avviso comparisse
  su tutte le pagine dell'Energia, anche sulla Giornaliera e sulla Mensile
  che i loro numeri li avevano. Adesso si scrive solo sulla pagina a cui i
  numeri mancano davvero; se sotto ci sono già quelli dello stesso periodo
  non si dice niente e si riprova da solo, e lo si dice soltanto se restano
  fermi per più di mezz'ora. Il testo è più corto.
- **Energia: l'anno non torna ogni settimana a far aspettare un minuto.**
  Su una casa con lo storico grande l'anno intero veniva richiesto di nuovo
  in una domanda sola ogni settimana, su ogni dispositivo: scadeva dopo un
  minuto e nel frattempo rallentava anche il giorno e il mese. Adesso, una
  volta scaduto, l'anno si chiede un mese alla volta per sei mesi, e al
  cambio del mese si chiede solo il mese appena chiuso.
- **Energia: una domanda scaduta non diventa «statistiche mancanti».** Dopo
  due letture andate male l'avviso poteva dire di controllare sensori che
  non avevano niente.

## 2.0.5

- **Pannello a muro: cambiare scheda è più svelto.** Passando da una scheda
  all'altra, e fra le linguette dentro una sezione (nel Clima, da Freddo a
  Caldo), il pannello rifaceva i conti di tutta la pagina a ogni tocco.
  Adesso tocca solo quello che cambia.
- **Pannello a muro: si riaccende prima.** Dopo un riavvio l'app del
  pannello aspettava di essere collegata alla casa prima di cominciare ad
  aprire la plancia. Adesso comincia subito, da dove stava la plancia
  l'ultima volta, e intanto si collega: qualche secondo in meno, dalla
  seconda accensione dopo l'aggiornamento. Finché la casa non risponde resta
  la schermata d'attesa di sempre.
- **Niente più riconnessioni continue verso Home Assistant.** Con due plance
  aperte insieme ognuna faceva ricollegare l'altra a ogni salvataggio, e
  l'add-on apriva un collegamento con Home Assistant anche per le domande a
  cui risponde da solo. Adesso il collegamento si apre solo quando serve.
- **Telecamere: il video può arrivare dritto da go2rtc.** Per chi ha un
  go2rtc suo: nella Configurazione dell'add-on, sotto «Avanzate», c'è
  «Indirizzo di go2rtc». Scritto quello, il video delle telecamere che go2rtc
  conosce — con lo stesso nome della telecamera — arriva da lui a chi guarda,
  senza passare da Home Assistant. Vuoto, tutto resta com'è; e dove go2rtc
  non si raggiunge, come da fuori casa, la plancia torna da sola alla strada
  di sempre.
- **Una telecamera aperta in grande non accende due video.** Con il popup
  aperto la tessera sotto continuava a ricollegare il suo video ogni pochi
  secondi. Adesso aspetta, e riparte quando il popup si chiude.

## 2.0.4

- **Le telecamere non diventano nere uscendo e rientrando nella sezione.**
  Lasciando la Sicurezza i video delle tessere si spengono, e rientrando la
  tessera restava nera — o sulla foto di minuti prima — finché il video non si
  ricollegava. Adesso tiene l'ultimo fotogramma finché il video non riparte,
  anche quando si chiude il popup di una telecamera.
- **Una telecamera «dal vivo» mostra davvero il video.** Sul muro, se la
  telecamera dava anche la foto, si vedeva la foto ferma col video acceso
  sotto. Adesso il video sta sopra.
- **Una telecamera di solo video che cade ci riprova.** Dopo una caduta,
  anche per un attimo di rete, restava nera fino a ricaricare la pagina.
- **Meno lavoro per il server di casa.** Il muro chiede un fotogramma solo
  alle telecamere che si vedono sullo schermo, e ferma il video di quelle
  rimaste fuori vista: con nove telecamere su un telefono le richieste a Home
  Assistant scendono a un terzo. Scorrendo, si aggiornano appena arrivano in
  vista.

## 2.0.3

- **La plancia con una sezione sola si apre su quella sezione, anche
  nell'app.** Una plancia con la sola Sicurezza e la Home spenta, aperta
  dall'app, restava sulla Home: i suoi widget, senza barra. Da Home Assistant
  si apriva giusta. Adesso si apre sulla sua sezione anche lì.
- **Telecamere più svelte ad aprirsi.** Quando il video diretto non riesce a
  collegarsi (succede soprattutto da fuori casa) il popup non aspetta più
  dieci o venticinque secondi: dopo pochi secondi passa da solo a un altro
  modo di mostrare il video, e non riprova la strada appena fallita.
- **Mentre si collega si vede la telecamera.** Al posto del riquadro grigio
  col triangolo «play» sfocato c'è l'ultima immagine, nitida, finché non
  parte il video.
- **☰ in alto come quello della Home.** Senza la Home il tasto del menu ha la
  stessa misura e lo stesso posto di quello della Home, e scorrendo se ne va
  con la pagina invece di restare sopra le schede.

## 2.0.2

- **La plancia arriva anche sul telefono appena associato.** Con un QR nuovo,
  soprattutto da fuori casa, l'app apriva la plancia vuota: la configurazione
  non faceva in tempo ad arrivare. Adesso ha il tempo che le serve, e se sul
  telefono c'è già quella giusta non viene rimandata.
- **Pannello a muro: le linguette restano uguali su ogni pagina.** Aprendo
  Energia (o un'altra pagina col titolo lungo) le altre linguette perdevano i
  nomi e la testa cambiava forma. Adesso la misura è una per schermo: è il
  titolo a stringersi, non le linguette.
- **Pannello a muro: i flussi dell'Energia si muovono.** Sui pannelli che
  lavorano leggeri i trattini dei flussi erano fermi; adesso corrono, a
  piccoli scatti per non affaticare il pannello.
- **☰ in alto con una sezione sola**, e l'auto di GdANav solo con la sua
  plancia. Con l'app 2.0.1.

## 2.0.1

- **Ruoli e plance, fino in fondo.** Le notifiche arrivano a un telefono solo
  se la sezione dell'avviso è accesa nella plancia che quel telefono ha
  aperto: con una plancia per le sole telecamere non arriva
  «elettrodomestico finito», l'antifurto e il campanello sì. Fumo, gas e
  acqua arrivano sempre. All'ospite arriva solo quello che l'invito permette
  (antifurto, telecamere). L'app riceve le sezioni spente della sua plancia,
  e chi la può configurare, per mostrare solo quello che serve; le ricariche
  dell'auto e «La tua giornata» si leggono solo da una plancia con Auto ed
  Energia. Con l'app 2.0.1.
- **Pannello a muro sul NSPanel.** Su 480×480 la testa resta intera su ogni
  pagina: ☰, titolo e ora non si tagliano più e l'ora ha sempre la stessa
  misura. Se le linguette non ci stanno scorrono da sole, e la testa non
  scivola più di lato.
- **Il ☰ anche senza la Home.** In una plancia senza la Home (per esempio
  solo Sicurezza) il ☰ compare nella barra in basso e apre il menu, quello
  di Home Assistant o quello dell'app.
- **Mini PC: la temperatura CPU si vede.** La card della temperatura
  ricompare appena la sua casella è compilata, senza ricaricare la pagina.
- **Stanze e Home più ordinate.** I nomi lunghi delle stanze vanno su due
  righe invece di tagliarsi; una caldaia accesa sta nella fila degli avvisi;
  lo spazio fra i blocchi della Home è uguale per tutti.
- **Rapporto al quadro ogni 15 minuti.** Di serie la casa manda il suo
  rapporto ogni quarto d'ora invece che ogni minuto, e la stessa plancia al
  massimo una volta l'ora: meno lavoro per il Mini PC. Chi aveva già scritto
  un numero nelle opzioni lo tiene.

## 2.0.0

- **Nuovo aspetto «Tenue».** Tutta la plancia, pannello a muro compreso, ha
  un aspetto nuovo e più calmo. Le testate e le tessere sono sobrie, le
  schede bianche hanno il filo, e ogni sezione mantiene il suo colore senza
  riempire tutto. Le scritte usano Inter e niente maiuscoletto. Le
  Temperature non hanno più arcobaleni ed emoji, e l'ora, la data e il meteo
  della Home stanno sulla stessa riga. Tutte le sezioni usano gli stessi
  caratteri e le stesse etichette. Chi preferisce la plancia di prima
  sceglie «Classico» nella nuova scheda «Stile» del Config, e la scelta vale
  solo per quello schermo.
- **Sicurezza, i modi della casa.** Quando l'antifurto passa a Casa, Notte o
  Fuori, oppure si disinserisce, la casa fa da sola quello che scegli in
  «Cosa fa la casa». Può spegnere le luci, chiudere le tapparelle (o aprirle
  al rientro), spegnere il clima o portarlo a una temperatura, e avviare
  scene e script. Lo fa il ponte, anche a pagine chiuse. È spento di serie.
- **«Stai entrando: disinserisci».** Quando la centrale comincia a contare
  il tempo d'ingresso, il telefono riceve la notifica con il tempo che
  resta. «Disinserisci» funziona solo dopo il volto o l'impronta.
- **«Chiama», se scatta l'antifurto.** Nella notifica dell'antifurto
  scattato c'è «Chiama» con il numero scelto su quel telefono, per esempio
  la vigilanza o un vicino.
- **Pannello a muro, tastierino all'ingresso.** Quando parte il tempo
  d'ingresso, il pannello si sveglia e apre da solo il tastierino per
  disinserire. È spento di serie.
- **Pannello a muro, il citofono fra i pannelli.** Dal pannello della
  cucina chiami quello della camera. Una chiamata in arrivo sveglia il
  pannello anche dal riposo, e durante la chiamata ci sono Rispondi,
  Rifiuta, Muto e Riaggancia. È spento di serie.
- **Persone e permessi.** I telefoni della casa sono divisi per ruolo:
  amministratori, famiglia e ospiti. Un ospite si invita con un QR che
  scade, valido da 4 ore a 7 giorni e per al massimo 4 telefoni. L'ospite
  non amministra e apre antifurto, serrature e telecamere solo se l'invito
  lo permette. Con GdAHome Base i telefoni sono 2 in tutto, ospiti
  compresi; con Premium non c'è limite.
- **Backup e trasloco.** L'add-on prepara una valigia chiusa con una parola
  (scrypt + AES-256-GCM) e il telefono la porta su una casa nuova. Dentro ci
  sono le plance, le automazioni facili, quello che l'add-on ha imparato
  della casa, i viaggi, gli storici di energia e clima e le foto delle
  stanze e del riposo. Le chiavi non ci vanno mai.
- **Arrivo a casa col navigatore.** In «Rientro» c'è la casella «Anche
  quando arrivi col navigatore». Se la accendi, la casa fa il rientro da 5 a
  30 minuti prima che tu arrivi.
- **Mini PC, «Se cade internet».** Quando internet resta giù per i minuti
  che scegli, la casa spegne e riaccende il modem e i dispositivi della rete
  che indichi. Se il modem non si riaccende da solo, lo riaccende lei e
  continua a riprovare finché non torna. I tentativi si fermano dopo il
  numero che scegli e ripartono un'ora dopo. Nella pagina del Mini PC si
  legge cosa sta facendo e com'è andata l'ultima volta. È spento di serie e
  si accende nel Config del server.
- **Automazioni, il modello «Buonanotte».** A un'ora che scegli (di serie
  alle 23:30) spegne le luci, abbassa le tapparelle e porta il clima a 18
  gradi.
- **Energia 2.0.** Lo storico lo tiene l'add-on: rete presa e ceduta, fasce,
  la casa ora per ora e tutti i carichi. La pagina si apre subito, senza
  chiedere niente al Recorder, e mostra il resoconto del mese con i
  consigli.
- **Stanze 2.0.** L'elenco si legge a colpo d'occhio, e la pagina di ogni
  stanza è più in ordine.
- **Robot.** Le stanze si scelgono toccandole sulla mappa o nell'elenco. Si
  scelgono anche la modalità (aspira, lava, aspira e lava…) e quante volte
  ripassare. Per i robot Dreame parte il comando di Dreame (#620).
- **Auto in carica.** Quando nel cavo passa corrente, la pastiglia dice «In
  carica» anche se la colonnina resta su «A» (#524).
- **Clima e Allerte.** Il clima che scalda ha il colore caldo e quello che
  raffresca il colore freddo (#618). La tessera delle Allerte può comparire
  solo quando c'è un'allerta (#619).
- **Il programma del clima rispetta chi spegne.** Prima, a ogni cambio di
  fascia il programma riaccendeva tutti i suoi termostati, anche quelli
  appena spenti con «Spegni tutto». Ora cambia i gradi solo a chi è acceso:
  chi è spento resta spento finché non lo riaccendi. Con la finestra tutto
  resta come prima: la finestra aperta spegne e, quando si chiude, i
  termostati si riaccendono. I programmi già salvati l'add-on li aggiorna da
  solo, senza cambiare fasce né gradi.
- **Luci di Natale, un orario per luce.** Ogni luce può seguire l'orario di
  tutte, averne uno suo (al tramonto o a un'ora, spegnimento e giorni) o
  restare solo a mano. L'orario di ogni luce si legge sotto il suo nome.
- **Una plancia nuova parte vuota davvero.** Il Clima rapido di una plancia
  senza clima configurato mostrava ancora stanze scritte a mano e la caldaia
  di casa, con «Caldaia accesa» in Home. Ora dice che non c'è niente da
  mostrare, e la caldaia la si aggiunge dalla scheda Clima.
- **Automazioni nell'elenco delle sezioni.** In Impostazioni c'è anche il
  loro interruttore: spento, la voce Automazioni sparisce dalla barra.
- **Home spenta, davvero.** Chi spegne la Home parte dalla prima sezione
  della barra, e in cima alle pagine non c'è più la freccia «← Home».
- **I widget seguono le sezioni.** Spegnere una sezione (Batterie, Salute…)
  toglie anche il suo widget dalla Home.
- **Telecamere: «Salva telecamera».** Con la ✏️ il pulsante salva solo quella
  telecamera, e c'è «Annulla modifica»: non serve più salvare tutta la sezione.
- **Telecamere più svelte.** Il popup non chiede più i server ICE a ogni
  apertura (si preparano quando si apre la pagina), e se la tessera sta già
  trasmettendo dal vivo il popup prende subito quel video.
- **Luci di Natale in piccolo.** Il riquadro con l'albero in Home è alto la
  metà, con interruttori e «Spegni tutte» sulla stessa riga.
- **Elettrodomestici.** Gli apparecchi senza watt (depuratore, cappa, forno)
  possono mostrare fino a quattro dati al posto dell'ultimo ciclo.
- **Sport dal vivo.** Durante la partita il riquadro mostra il minuto (o
  «Intervallo»), i marcatori e gli espulsi.
- **Proxmox.** La plancia legge anche la nuova integrazione Proxmox VE di
  Home Assistant, quindi CPU, memoria, disco e storage tornano visibili.
  Con la stessa integrazione si vedono anche gli aggiornamenti in attesa
  del nodo, col loro numero.
- **Home Assistant 2026.12.**
  - L'integrazione non usa più una funzione che HA dichiara superata e che
    smetterà di funzionare con la 2027.8: l'avviso nel registro sparisce.
  - Plancia e add-on chiedono a un meteo solo le previsioni che dà: con un
    servizio che dà solo i giorni, il registro di HA non si riempie più di
    errori ogni mezz'ora.
- **Pannello a muro.**
  - **Il custode.** Rimette in piedi il pannello da solo quando la rete di
    casa torna dopo un buco.
  - **Colpo d'occhio.** Ogni pannello ha la sua stanza, con i tasti a
    scelta.
  - **Misure dello schermo.** Il 4x2 sta in quattro colonne sull'8 pollici
    16:10, e le linguette tengono il nome sul 15 pollici. Sul NSPanel l'ora
    sta dentro la testata.
  - **Cambio scheda più leggero.** Tornando sulla prima pagina il pannello
    non ridisegna più tutto da capo: sui pannelli piccoli la prima pagina si
    apre veloce come le altre, e lo schermo resta libero per i tocchi (anche
    per il ☰).
  - **La griglia che scorre.** Si ferma sempre a una riga intera e torna in
    cima cambiando pagina: la prima riga non resta tagliata sotto la
    testata.
- **Rifiniture.**
  - Nella Home, persone e widget sono sulle stesse colonne, e la voce
    Salute compare subito nella barra.
  - Le scritte sopra foto e disegni restano bianche.
  - La presa nella tessera della luce risponde al tocco.
  - Porte e oblò dicono «Chiuso»/«Aperto».
  - L'RSSI resta «-61 dBm».
- **Meno CPU.** L'add-on non rilegge più tutta la configurazione della
  plancia a ogni cambio di stato di Home Assistant. Il «prima» dei mini video
  del movimento si tiene solo quando la notifica può partire (casa vuota,
  notte o «sempre»): di giorno, con la casa abitata, niente più istantanee
  continue alle telecamere.

## 1.19.103

- **Pannello a muro, «Impostazioni pannello».** Nel menu del pannello le voci
  Wi-Fi, Schermo e Suono diventano una sola, «Impostazioni pannello», che ha
  dentro tutto: la rete, la luminosità, il volume, la data, l'ora e il fuso
  come li sa il pannello. Ognuna ha il suo tasto verso la pagina di Android
  («Cambia rete», «Cambia data, ora e fuso»…), e sotto ci sono le altre
  impostazioni di Android (rete e Internet, lingua, tastiera, app, memoria,
  info dispositivo…), senza uscire da GdAHome. Se una pagina di Android non
  ha la freccia per tornare, dopo 5 minuti GdAHome torna davanti da sola.

## 1.19.102

- **Shelly Wall Display: la diagnosi cerca chi disegna il pulsante «S».**
  Sopra GdAHome resta il pulsante dello Shelly (la «S» e la freccia in alto
  a destra). Il software dello Shelly gira come parte del sistema, e Android
  non permette di togliergli il diritto di disegnare sopra le altre app.
  Per spegnere solo il pulsante bisogna sapere quale suo pezzo lo disegna:
  la diagnosi del pannello adesso ha la voce «Il pulsante dello Shelly», coi
  servizi accesi del software dello Shelly, le sue finestre e i suoi pezzi
  che possono essere il pulsante.
- **Pannello a muro da 4 pollici a densità bassa: i nomi interi.** I nomi
  delle schede non finiscono più coi puntini: vanno a capo (fino a tre
  righe), un po' più grandi e con un filo d'aria tra le lettere, che prima
  si attaccavano.
- **La diagnosi dice quando è stata messa l'animazione d'avvio.** La voce
  «Animazione d'avvio» mostra quando il file è stato scritto, quando il
  pannello si è acceso, cosa ha detto l'animazione all'accensione e le
  impostazioni di sistema che la riguardano: un'animazione scritta dopo
  l'accensione si vede dalla volta dopo.

## 1.19.101

- **Shelly Wall Display X2: all'accensione GdAHome la riapre l'add-on.**
  Sullo Shelly X2 (Android 8.1), il software dello Shelly appena parte
  chiude a forza le app degli altri, GdAHome compresa. Un'app chiusa così
  Android non la riavvia più da sola, e nessuna delle strade provate da
  dentro il pannello poteva funzionare. Lo stesso comportamento l'ha visto
  chi usa altre app su questo pannello. Adesso l'add-on controlla ogni
  mezzo minuto i pannelli Shelly che non sono collegati alla casa: se il
  pannello è acceso da almeno 50 secondi e davanti non c'è GdAHome, la
  riapre, come faceva a mano «Aggiorna il software». Lo fa al più tre volte
  per accensione, e non più quando GdAHome si è collegata: chi poi apre lo
  Shelly apposta non viene riportato indietro.
- **«Riavvia»: «tornato» quando la plancia si vede.** La console diceva «Il
  pannello è tornato in 34 s» appena l'app si ricollegava alla casa, mentre
  sul pannello c'era ancora la barra di caricamento per altri dieci secondi.
  Adesso aspetta che l'app dica che la plancia è a schermo.
- **Pannello a muro, la «Cornice foto» non sparisce più.** Dopo un
  aggiornamento o un riavvio il collegamento del pannello col ponte ci mette
  un po' a tornare: la prima richiesta dell'elenco delle foto andava a vuoto,
  e il pannello per dieci minuti credeva che di foto non ce ne fossero e
  mostrava il cielo al posto della foto. Adesso una richiesta andata a vuoto
  non cancella le foto che si sapevano e si ripete dopo venti secondi; e il
  pannello ricorda l'ultimo elenco (solo i nomi delle foto, mai le foto, che
  restano nel ponte), così all'accensione la cornice riparte subito.
- **Pannello a muro da 4 pollici a bassa densità: caratteri della misura
  giusta.** Su alcuni pannelli quadrati da 480×480 (per esempio lo
  YC-SM41P, Android 13) lo schermo dichiara una densità bassa: la pagina
  vede 640 pixel per lato invece di 480, e la plancia a muro passava alla
  forma da tablet rimpicciolita a metà, con i testi minuscoli. Adesso la
  forma compatta si sceglie sui pixel veri dello schermo, e i testi hanno la
  stessa misura che sull'NSPanel da 4 pollici. Tablet e pannelli da 7
  pollici non cambiano. La diagnosi del pannello dice anche la densità e la
  grandezza dei caratteri di Android.
- **Pannello leggero col root: l'animazione d'avvio GdAHome.** Sul pannello
  leggero GdAHome è un'app, e all'accensione restava l'animazione del
  produttore. Se il pannello dà il root (come i sistemi «userdebug», col
  `su` di Android), l'add-on, una volta, mette l'animazione d'avvio
  GdAHome: apre la parte di sistema con lo strumento di Android `remount`,
  che la prima volta chiede un riavvio (l'add-on lo fa da solo), e tiene una
  copia di quella di prima sul pannello. Senza root, o se il pannello non si
  lascia aprire (programma d'avvio bloccato), non tocca niente e la diagnosi
  dice perché.
- **GdANav, «Clima dell'auto» nel viaggio: solo i comandi dell'auto.**
  L'elenco offriva ogni climatizzatore, interruttore e ventilatore di Home
  Assistant, quelli della casa compresi. Adesso mostra solo quelli dell'auto
  scelta per il viaggio: prima i comandi del clima già associati alla
  vettura, poi quelli dello stesso dispositivo di Home Assistant delle sue
  entità (o, se i dispositivi non si conoscono, quelli col nome che comincia
  come il suo). Un clima già scelto in un viaggio salvato resta. Se il clima
  dell'auto è un pulsante (`button.…`), all'ora giusta si preme.

## 1.19.100

- **Shelly Wall Display: all'accensione GdAHome, per davvero.** La diagnosi
  dopo un riavvio ha mostrato il perché: GdAHome OS e GdAHome Muro erano
  state fermate a forza (Android non manda l'avviso di accensione a un'app
  ferma, quindi nessuna delle due poteva riaprire GdAHome), e la schermata
  home era tornata quella dello Shelly, che gira come app di sistema e se la
  riprende. Adesso, solo dove c'è il software dello Shelly, l'add-on fa di
  GdAHome Muro la proprietaria del pannello (Android lo lascia fare via ADB
  se sul pannello non ci sono account) e GdAHome Muro fissa GdAHome OS come
  home persistente: quella nessun'altra app la può cambiare, e
  all'accensione Android la apre anche se l'app era stata fermata. Avviene
  con «Aggiorna il software» e all'installazione. Togliendo GdAHome si toglie
  anche questo, prima di disinstallare. Il software dello Shelly resta e
  comanda i suoi relè; il suo tasto «S» e «Apri il software del produttore»
  continuano a portare allo Shelly.
- **Diagnosi**: in «Chi resta davanti all'accensione» anche chi è
  proprietario del pannello e la home persistente.

## 1.19.99

- **«Riavvia» riavvia anche lo Shelly Wall Display.** Sui pannelli senza
  root i tre modi di riavviare passavano tutti da `su`, che lì non c'è: la
  console diceva «Il pannello non si è riavviato». Adesso per primo si chiede
  il riavvio ad ADB stesso (`adb reboot`), che non ha bisogno di root.
- **Shelly, il ritorno a GdAHome all'accensione: più tentativi, e un diario.**
  GdAHome Muro prova a rimettere davanti GdAHome dieci volte nei primi
  quattro minuti, e scrive ogni passo in un file suo (`accensione.txt`), che
  il registro di Android, corto sullo Shelly, non cancella.
- **Diagnosi, «Chi resta davanti all'accensione».** Se un'app è «bloccata»
  davanti, se le nostre app sono ferme (Android non manda l'accensione a
  un'app ferma), il diario di GdAHome Muro, quando si sono aperte le nostre
  app e lo Shelly dopo l'accensione, e i rifiuti di Android.

## 1.19.98

- **La plancia vecchia non compare più.** Se i moduli della plancia
  tardavano più di otto secondi ad arrivare, per esempio la prima volta dopo
  un aggiornamento dell'add-on, quando l'app deve riscaricarli tutti, la
  pagina mostrava il suo guscio di base, la plancia di due anni fa: il meteo
  grande, le «Azioni rapide», la barra in basso con le emoji. Adesso il velo
  d'avvio resta e dice «Scarico l'aggiornamento della plancia…». Se un modulo
  non arriva, la pagina si ricarica da sola, al più due volte; poi dice che la
  plancia non è arrivata per intero, con il tasto «Riprova». Vale nell'app,
  nel pannello di Home Assistant e sui pannelli a muro.
- **Shelly Wall Display, il ritorno a GdAHome all'accensione è più
  robusto.** I tentativi di rimettere davanti GdAHome (a 15, 45, 90 e 150
  secondi) li porta la sveglia di Android, e non si perdono più se Android
  chiude l'app subito dopo l'accensione. Ogni tentativo lascia una riga nel
  registro, e la diagnosi del pannello la mostra nella sezione «Avvio»:
  si vede se è partito, se GdAHome era già davanti o perché non si è aperta.

## 1.19.97

- **Shelly Wall Display, all'accensione torna GdAHome.** Aperto il
  software dello Shelly dalle «Informazioni» (per l'ADB), spegnendo e
  riaccendendo il pannello restava lo Shelly, e senza tasti da lì non si
  tornava. Adesso, acceso il pannello, GdAHome Muro guarda chi c'è davanti
  e, se è lo Shelly, riapre GdAHome: più volte nei primi due minuti, perché
  lo Shelly può tornare sopra. Solo dove c'è il software dello Shelly.
- **«Aggiorna il software» riporta GdAHome davanti** sui pannelli installati
  accanto al software del produttore: rimessa la schermata home, la riapre
  subito, senza dover riavviare.
- **Diagnosi del pannello:** due voci nuove, «La schermata home» (quale apre
  Android adesso) e «Sopra le altre app» (chi disegna sopra GdAHome, come il
  quadratino che pulsa in alto a destra sullo Shelly).

## 1.19.96

- **Pannelli a muro, la copia che si fermava a un passo dalla fine.** Sullo
  Shelly Wall Display la copia arrivava a «24 MB di 24 MB» e poi diceva «la
  sua rete non regge» (GdAHome OS si fermava allo stesso modo a 3 MB). Gli
  ultimi byte erano ancora in viaggio quando l'add-on chiudeva il
  collegamento, e ogni ripresa, che manda solo la coda, la perdeva di
  nuovo. Adesso il collegamento resta aperto finché sul pannello non è
  arrivato tutto. E se la copia si ferma lo stesso vicino alla fine, la si
  rifà intera con `adb push`, che i byte li conta: a quel punto la rete ha
  già dimostrato di reggere.

## 1.19.95

- **Pannelli a muro, «Acceso adesso» come nei Telefoni.** Un pannello
  staccato restava «Acceso adesso» fino al giro dei controlli, ogni sei
  ore. Adesso la pagina dei pannelli segue il collegamento del pannello,
  come la pagina «Telefoni»: staccato, diventa rosso nel giro di pochi
  secondi.
- **Pannelli a muro, il pannello pieno lo si dice.** Una copia verso il
  pannello che si fermava sempre allo stesso punto (per esempio
  «La copia di GdAHome OS si era fermata a 3 MB: riprendo da lì…», fino
  all'errore) diceva «la sua rete non regge». Adesso, prima di copiare,
  l'add-on guarda quanto posto c'è sul pannello, toglie gli avanzi suoi
  dei tentativi andati male e, se ancora non basta, dice quanto serve e
  quanto resta. La diagnosi ha la sezione «Spazio sul pannello».
- **Pannelli a muro, l'ADB di rete resta aperto dopo un riavvio** anche
  sui pannelli dove solo root può fissarlo (come lo Shelly e i 4" POE).
- **Plancia a muro, Musica: il titolo si legge di nuovo.** I tasti Scegli,
  Radio e Gruppo, se non c'è posto accanto al nome, vanno a capo sotto la
  copertina invece di stringere il titolo a poche lettere.

## 1.19.94

- **Le entità nuove nelle loro stanze.** Su una plancia già sistemata
  l'autorilevamento non tocca luci, stanze, clima e telecamere, e così
  un'entità aggiunta dopo non arrivava in nessuna stanza. Adesso il
  riepilogo dell'autorilevamento le elenca («nome → stanza»): quelle che
  nessuna scheda usa ancora, che in Home Assistant hanno un'area col nome
  di una stanza della plancia. Si mettono solo spuntando la casella «Metti
  N entità nuove nelle loro stanze», che nasce spenta; quello che c'è già
  resta com'è, e ognuna si sposta o si toglie dalla tendina della stanza.
- **Home Assistant 2026.12.** Chi non è amministratore apre di nuovo la
  plancia e l'app dall'add-on: la sessione dell'ingress passa dalle vie
  nuove, e sugli Home Assistant di prima da quelle di sempre. I
  dispositivi «figli» senza stanza stanno in quella del dispositivo padre,
  e il ponte legge anche il nuovo `X-Forwarded-Prefix`.
- **Pannelli a muro, «Aggiorna il software» dice perché non parte.** Se
  l'add-on non arriva al pannello (lo Shelly chiude l'ADB di rete quando si
  riaccende), il menu non dice più «Aggiornamento partito» a vuoto: dice
  il perché e come riaprirlo dalle impostazioni del produttore.

## 1.19.93

- **Plancia a muro, il 7 pollici largo.** Sui pannelli piccoli ma larghi
  (come lo Shelly Wall Display X2) la riga in alto (luci accese,
  temperatura, antifurto, chi è in casa) e il meteo stanno nella testa,
  senza togliere posto ai riquadri. E la griglia 4×2 scelta sta davvero in
  quattro colonne: le colonne si decidono dalla larghezza dello schermo,
  non più fisse a tre.
- **Plancia a muro, l'azione con uno stato lo dice.** Un'azione che
  accende e spegne qualcosa (un'automazione, un interruttore, una luce) non
  è più una «Scena» grigia: dice «Attiva» o «Disattivata» col suo
  interruttore, e al tocco cambia subito.
- **Pannelli a muro, l'indirizzo nuovo si trova da solo.** Se un pannello
  cambia indirizzo nella rete (ad esempio dopo essere stato spento), la
  console lo ritrova dall'app del pannello che si ricollega: non resta più
  «non raggiungibile» all'indirizzo vecchio.
- **Shelly Wall Display, l'ADB di rete resta aperto.** Al primo contatto
  l'add-on chiede al pannello di tenere aperto l'ADB di rete anche dopo una
  riaccensione. Se è chiuso, la console dice come riaprirlo dal pannello.
- **L'app del pannello 1.19.44**: «Apri il software del produttore» nel
  menu, e dalle schermate di Android si torna a GdAHome da soli dopo tre
  minuti.

## 1.19.92

- **Plancia, i cambi di stato una volta sola.** Ogni cambio di stato di
  Home Assistant arrivava alla plancia due o tre volte sullo stesso
  collegamento: la sezione Energia, tornando a galla o risvegliandosi,
  poteva iscriversi agli stati una seconda volta mentre la prima iscrizione
  era ancora in corso. Ora l'iscrizione parte una volta sola. Sui pannelli
  a muro meno lavoro a ogni cambio di stato.
- **Analisi del pannello, i doppioni.** La riga dei cambi di stato doppi
  dice anche quanti arrivano sullo stesso collegamento: deve essere 0.

## 1.19.91

- **Plancia a muro, finestre aperte e chiuse.** I comandi e le schede del
  muro dicono quello che dice il sensore: «Finestra aperta» e «Finestra
  chiusa», «Porta aperta» e «Porta chiusa», «Aperto» e «Chiuso»,
  «Movimento», come la plancia normale, non piu' «Acceso» e «Spento».
- **Plancia a muro, la prima volta dopo un aggiornamento.** Quando l'app
  del pannello si aggiorna, Android butta la cache dei disegni della scheda
  video e la prima apertura di Clima passava da 1,3 a 6 secondi. Ora l'app
  se ne accorge appena parte e la plancia disegna le pagine una volta di
  nascosto: misurato, 2,5 secondi. Agli avvii normali non fa niente.
  «Prepara le pagine dopo un aggiornamento», acceso di serie.

## 1.19.90

- **Analisi hardware, la prima volta lenta.** La misura del riscaldamento
  delle pagine ora fa tre giri: come di solito, con la cache dei disegni
  della scheda video svuotata (come dopo un aggiornamento dell'app) e con la
  cache svuotata e il riscaldamento. Dice se la lentezza della prima volta
  viene da li' e se conviene riscaldare le pagine dopo un aggiornamento.
  L'analisi intera puo' durare fino a 20 minuti.

## 1.19.89

- **Clima rapido, la finestra aperta.** Con Versatile Thermostat e la
  finestra aperta il tasto mostra quello che hai chiesto: rosso se il caldo
  è acceso, coi gradi impostati, e un tocco lo spegne (grigio: lo accende).
  Sotto il nome l'icona della finestra davanti alla barra della valvola,
  che resta; senza valvola la scritta «Finestra aperta». Sul telefono e sul
  muro.
- **Muro, le schede del Clima con la finestra aperta.** Anche le card
  normali della pagina Clima seguono quello che si è chiesto al termostato
  e dicono «Finestra aperta» (nella card piccola, l'icona accanto ai gradi).
- **Muro, «Prepara le pagine all'avvio».** Nelle Altre impostazioni: poco
  dopo che l'app parte, il tablet disegna le pagine una volta di nascosto,
  così la prima apertura non è lenta. Spento di serie.
- **Analisi hardware, il riscaldamento delle pagine.** Riavvia l'app del
  muro due volte e apre le pagine senza e con la preparazione, poi dice se
  conviene accenderla. L'analisi può durare fino a 18 minuti.

## 1.19.88

- **Analisi hardware, che cosa costa disegnare la pagina lenta.** La pagina
  che la prima volta ci mette di più a comparire si rifà da capo togliendo
  un effetto alla volta (disegni, ombre e filtri, sfumature, immagini,
  angoli tondi), e per ognuna si legge quanto lavora la scheda video. Solo
  per la prova: alla fine la plancia torna com'era. Durante l'analisi il
  pannello si ricarica qualche volta da solo.

## 1.19.87

- **Analisi hardware, il cambio di pagina anche col pannello a riposo.**
  Con l'orologio, il cielo o la cornice delle foto le schede non ci sono, e
  la misura diceva che il pannello non aveva due pagine fra cui cambiare.
  Ora prima sveglia la plancia, come una mano, e poi misura.

## 1.19.86

- **Analisi hardware, il cambio di pagina misurato sul pannello.** Una
  misura nuova, «Il cambio di pagina»: la plancia si ricarica, si passa da
  una scheda all'altra due volte (la prima e la seconda) e si legge quanto
  ci mette e dove va il tempo (codice, disegno, immagini). Serve a capire
  perché il primo cambio di scheda è lento su un pannello.

## 1.19.85

- **Pannelli a muro, solo gli stati che servono, di serie.** La casella
  «stati_al_muro» ora è accesa: al pannello arrivano subito le entità che
  mostra, le altre al massimo ogni cinque minuti. Sui pannelli provati il
  lavoro dell'app è sceso da circa il 12% a meno del 3%. Si può spegnere
  dalla configurazione dell'add-on.
- **Pannello a muro, la griglia del Clima rapido si sceglie.** Nella pagina
  Clima con le azioni rapide c'è la voce «Griglia»: automatica come prima,
  oppure 2×2, 3×2, 4×2, 3×3, 4×3 e le altre. Le stanze in più scorrono.
- **La valvola dei termosifoni anche da Versatile Thermostat e Netatmo.**
  L'apertura della valvola si legge anche da questi termostati, nel pannello
  a muro e nel popup del Clima.

## 1.19.84

- **Pannello a muro, la pagina Caldo entra tutta.** Con tante stanze le
  carte non vanno più a capo fuori dallo schermo, e i nomi lunghi si
  dividono su due righe invece di essere tagliati o di finire sopra
  l'icona.
- **Pannello a muro, la valvola dei termosifoni.** Sotto il nome della
  stanza c'è quanto è aperta la valvola, con una barretta. Il tocco sulla
  carta fa quello che faceva: accende o spegne il riscaldamento.
- **Plancia, il popup del Clima come il pannello a muro.** Le carte del
  clima rapido hanno lo stesso disegno del pannello: icona della stanza,
  temperatura impostata, quella della stanza e la valvola aperta.
- **Pannelli a muro, solo gli stati che servono (da provare).** Una casella
  nuova, «stati_al_muro», fa arrivare subito al pannello solo le entità che
  ha a schermo e le altre al più ogni cinque minuti. È spenta: accendila,
  e confronta «Analisi hardware» prima e dopo; se un pannello sembra in
  ritardo su qualcosa, spegnila.

## 1.19.83

- **Pannello a muro, la plancia torna a disegnarsi come prima.** Sugli
  NSPanel mostrarla direttamente con Android la rendeva più lenta (il doppio
  del tempo per ogni immagine): torna il modo di prima, più fluido su questi
  pannelli.
- **Pannello a muro, meno lavoro per disegnare.** Sui pannelli la pagina
  Energia non tiene più il pannello occupato a ridisegnare: i trattini del
  flusso restano fermi e la pagina si apre in un attimo. La pagina Luci usa
  meno strati, il riposo entra senza dissolvenza e lo sfondo sfocato della
  cornice si disegna una volta sola. L'aspetto resta lo stesso.
- **Pannelli a muro, un lavoro alla volta.** Aggiornamento, analisi,
  riavvio e logo non si accavallano più sullo stesso pannello: chi arriva
  dopo si sente dire cosa c'è in corso. Un aggiornamento fallito si
  riprova al giro dopo invece di lasciare il pannello «occupato».
- **Pannelli a muro, le copie riprendono da dove erano.** Su una rete lenta
  la copia dell'app non si taglia più dopo dieci minuti: va avanti finché
  avanza, riprende dal punto in cui era arrivata e alla fine si controlla
  che sia intera.
- **Pannelli a muro, «non risponde» detto meglio.** Dopo un'interruzione
  del Wi-Fi l'add-on aspetta fino a un minuto che il pannello torni
  raggiungibile, e distingue un pannello spento da uno con l'ADB chiuso o
  da autorizzare.
- **Installazione su pannelli e tablet non conosciuti, più prudente.** La
  pulizia non tocca più l'installatore di pacchetti di Android, la WebView
  e la tastiera in uso anche se aggiornate, né le sovrapposizioni di
  sistema; l'ADB di rete si fissa prima di togliere qualcosa. Sui
  dispositivi che non sono NSPanel né Shelly la verifica mostra in giallo
  cosa verrebbe tolto.
- **Analisi del pannello più completa.** Dice quanti dati arrivano dalla
  casa, quanti arrivano due volte e quanti fotogrammi disegna il pannello:
  servono a misurare le prossime migliorie prima di farle uscire.

## 1.19.82

- **Analisi del pannello completa anche con un Wi-Fi in difficoltà.** La
  misura della velocità della rete, che manda alcuni megabyte avanti e
  indietro, ora è l'ultima parte dell'analisi: su un Wi-Fi lento teneva
  occupato il pannello per minuti e tutte le parti dopo di lei restavano
  senza risposta.

## 1.19.81

- **Pannelli a muro, l'aggiornamento non resta fermo nella copia.** Se la
  copia dell'app verso il pannello non avanza per un minuto e mezzo, l'add-on
  si ricollega e riprova da capo. Se si ferma di nuovo lo dice chiaramente
  (la rete del pannello non regge: riavvialo e aggiorna), invece di restare
  ore su «mancano ~226 min».

## 1.19.80

- **Pannelli a muro: sul pannello resta solo GdAHome.** L'installazione non
  toglie più soltanto le app Sonoff e Shelly che conosce: tiene Android di
  base, quello che fa funzionare l'hardware del dispositivo e GdAHome, e
  toglie tutto il resto del produttore, anche su un pannello o tablet mai
  visto. Si può sempre tornare indietro con «Rimetti il software del
  produttore». Sullo Shelly Wall Display la sua app resta, perché comanda i
  relè e i sensori. I pannelli già installati si ripuliscono al prossimo
  aggiornamento.
- **L'analisi del pannello non resta più ferma.** Una parte che non risponde
  viene saltata dopo un tempo massimo, e l'analisi arriva sempre alla fine.
- **Il logo d'avvio sui pannelli che lo tengono altrove.** La partizione del
  logo si cerca anche dove la tengono alcuni NSPanel; se la lettura non
  riesce si riprova e si dice di riprovare.

## 1.19.79

- **Pannello a muro più svelto nel cambiare scheda.** Sui pannelli Android
  (NSPanel) la plancia la mostra direttamente Android, invece di passare
  ogni fotogramma attraverso l'app: il tocco su Luci, Clima, Energia o Auto
  cambia pagina senza aspettare.
- **Clima rapido, la scheda Caldo si vede sugli NSPanel.** Al posto dei
  tasti c'erano solo dei puntini rossi: ora i termostati si vedono tutti,
  con i gradi impostati e quelli della stanza.
- **Pagina Auto con la foto della tua auto.** Il pannello prende da solo la
  foto che l'auto ha nella sezione Auto della plancia, ferma o col cavo
  attaccato, al posto del disegno.
- **Cornice foto a schermo pieno.** La foto riempie lo schermo, centrata e
  ferma, sia sul pannello quadrato sia su quello largo; resta intera con lo
  sfondo sfocato solo quando riempire ne taglierebbe quasi metà.

## 1.19.78

- **Pannello a muro, la pagina Energia diventa un flusso.** Solare, rete,
  batteria e casa sono collegati da linee in cui l'energia scorre nel verso
  giusto, più veloce quando la potenza è alta e ferma quando non passa niente.
  È leggera anche sul NSPanel e si ferma a riposo.
- **Pannello a muro, la nuova pagina Auto per la ricarica dell'auto
  elettrica.** Batteria e autonomia, cavo, potenza, kWh della sessione e ora
  di fine; avvia e ferma, corrente, modalità e limite di carica con tasti
  grandi. Le entità si prendono dalla plancia o si propongono da sole.
- **Pannello a muro, il Clima rapido riempie lo schermo.** Le stanze si
  dispongono secondo quante sono e la grandezza del pannello, con le stanze
  disegnate (divano, cucina, letto, orsetto…) che si colorano col freddo e col
  caldo, e con i gradi impostati e quelli della stanza, anche in Caldo.
- **Pannello a muro, il tocco non si perde.** Un dito tenuto un attimo o
  mosso di qualche pixel ora cambia linguetta e comanda la luce; le
  linguette ridotte a icona sono più facili da prendere.
- **Pannello a muro, le luci scorrono senza scatti.** La lista non si
  aggancia più di colpo quando si alza il dito.
- **Cornice foto, la foto si vede intera.** Una foto troppo diversa dallo
  schermo non si taglia più ai lati: si mostra intera, sulla stessa foto
  sfocata.
- **Config del muro, l'anteprima si vede intera** e la pagina Energia non
  chiede le entità se la plancia ha già la sezione Energia.

## 1.19.77

- **Pannello a muro da 4 pollici, il clima col nome intero.** Con tre caselle
  per riga il disegno e i gradi si prendevano la riga e del nome restava
  l'iniziale («C.», «S.», «B.»). Quando la casella ha l'altezza, in alto ci
  sono il disegno e i gradi e sotto il nome intero, fino a due righe.
- **Pannello a muro, le linguette in alto rispondono subito.** Cambiare pagina
  era lento: la pagina nuova si disegnava dentro il tocco e ogni volta si
  rimisuravano titolo e linguette. Ora la linguetta si accende subito, la
  pagina arriva un attimo dopo, e le misure si ricordano per pagina.
- **L'analisi di un pannello legge meglio la prossimità e i fili.** Le ultime
  misure del sensore di prossimità ora si trovano, e la sezione «Fili al
  lavoro» non resta vuota se un processo finisce mentre la si legge.

## 1.19.76

- **Il registro dei pannelli a muro torna leggibile.** GdAHome Muro scriveva
  una misura del sensore di prossimità ogni due secondi, e il registro del
  pannello si riempiva solo di quelle: le righe che servono a capire un
  problema (l'avvio, la rete, gli errori) sparivano prima che qualcuno le
  leggesse. Ora resta ogni «vicino»/«lontano», con la sua misura, e una
  misura al minuto.
- **L'analisi di un pannello mostra il registro vero dell'app.** Su alcuni
  pannelli la sezione «Registro di GdAHome Muro» era piena delle righe che
  l'analisi stessa lasciava leggendo i file; adesso si saltano. E nella
  sezione «La prossimità» i «vicino»/«lontano» stanno prima, per conto loro,
  sopra le ultime misure.

## 1.19.75

- **L'add-on riparte anche quando la porta 8099 è occupata.** Dalla 1.19.35
  l'add-on usa la rete della macchina di Home Assistant, e la porta della
  console (8099) poteva tenerla un altro programma: il ponte non partiva e
  riprovava per sempre («EADDRINUSE 0.0.0.0:8099»), e l'app non entrava né
  da fuori né, a volte, da casa. Adesso la porta la sceglie Home Assistant
  fra quelle libere. E un avvio andato storto non si tiene più occupate le
  sue porte.
- **Allarme, il codice**: nel tastierino della plancia i pallini compaiono
  mentre scrivi, uno per cifra, come sulla plancia a muro. Prima erano
  quattro fissi, e un codice da sei cifre sembrava non entrare.

## 1.19.74

- **All'accensione del pannello, una barra dice a che punto è.** GdAHome OS
  (l'animazione d'avvio) e GdAHome Muro mostrano lo stesso logo fermo
  dell'accensione con sotto una barra d'oro: cresce dal primo secondo, l'app
  la continua da dove era, e si riempie quando la plancia si vede. Niente più
  anello che gira, iniziali o schermo vuoto fra un pezzo e l'altro. Arriva
  sui pannelli aggiornando GdAHome OS dalla pagina «Pannelli a muro».
- **Dopo un riavvio il pannello entra nella casa appena c'è il Wi-Fi.** L'app
  del pannello aspettava fino a mezzo minuto fra un tentativo e l'altro: il
  Salone è entrato nella casa 35 secondi dopo che la rete c'era già. Ora
  riprova al più ogni tre secondi, e l'analisi dice quando il Wi-Fi si è
  collegato e ogni passo del collegamento con la casa.
- **Riavviare un pannello a muro dice quando è tornato.** «Riavvia», nella
  pagina «Pannelli a muro», adesso segue il pannello fino in fondo con una
  barra a tre tratti: «Si spegne», «Android si accende», «GdAHome si apre».
  Accanto ci sono i secondi e quanto ci vuole di solito (dalla seconda volta,
  quanto ci ha messo quel pannello l'ultima volta). Il pannello è tornato
  quando GdAHome sul pannello si è ricollegato alla casa: la barra diventa
  verde e dice «Il pannello è tornato in 47 s», con i secondi di Android e di
  GdAHome, poi dopo un po' la scheda torna quella di sempre. Se una fase non
  arriva in tre minuti la barra si ferma, gialla o rossa, e dice dove (Android
  che non risponde, GdAHome che non si ricollega) e cosa fare; gli altri tasti
  restano liberi. La stessa barra c'è nel passo «Riavvio» dell'installazione,
  e una più piccola nella mattonella «Pannelli a muro» della Casa. Il riavvio
  lo segue l'add-on: si può chiudere la console e riaprirla, e si ritrova il
  punto giusto.

## 1.19.73

- **«Collegato adesso» vuol dire collegato davvero, anche da fuori casa.** Un
  telefono che entrava dal tramite e poi spariva — la rete persa, l'app
  chiusa dal sistema — restava «collegato adesso» nella console per minuti,
  mentre l'app stava ancora cercando la casa. Ora vale come in casa: un
  minuto e mezzo senza sentirlo, e il collegamento si chiude. L'app, aperta,
  si fa sentire da sola ogni mezzo minuto, quindi chi la sta usando non se
  ne accorge.
- **Nel registro ogni uscita ha la sua riga.** Accanto a «… è entrato da …»
  c'è sempre «… è uscito da … dopo …», col perché («nessun segno di vita»,
  «questo dispositivo è stato staccato» …) o «senza un perché» quando il
  telefono se n'è andato e basta. Prima si scriveva solo qualche uscita, e
  un telefono buttato fuori dal battito non lasciava traccia: guardando il
  registro sembrava sempre dentro.

## 1.19.72

- **L'aggiornamento compare in Home Assistant solo quando è pronto.** Prima
  compariva appena il rilascio era fatto, una ventina di minuti prima che le
  immagini dell'add-on fossero pubblicate: chi premeva «Aggiorna» in quel
  momento — o sempre, se la costruzione falliva, come con la 1.19.71 — si
  prendeva «An unknown error occurred with app …_gdahome». Ora il numero
  nuovo arriva al negozio solo dopo che le immagini di tutte le architetture
  sono pubblicate.
- **Mai più «502: Bad Gateway» senza spiegazione.** Se l'add-on non riesce
  ad avviarsi — il disco di Home Assistant pieno, la porta dell'app già presa
  da un altro programma — prima restava acceso ma muto, e la plancia nella
  barra laterale diceva solo «502: Bad Gateway». Ora la porta della plancia si
  apre per prima, sempre: con la porta dell'app occupata la plancia funziona
  lo stesso e il registro dice quale porta cambiare; e se l'avvio cade, la
  pagina dice «GdAHome non è partito» con il motivo, e l'add-on riprova da
  solo ogni 30 secondi.

## 1.19.71

- **Le luci del pannello a muro si mettono in fila come vuoi.** Nella pagina
  «Tutte le luci», dal config del muro, la riga «Ordine delle luci»: come
  nella plancia (di serie, come prima), per stanza, per nome dalla A alla Z,
  o a mano — trascinando le luci per la maniglia o con le frecce. Una luce
  aggiunta dopo nella plancia va in fondo, una tolta sparisce.
- **Il Clima del pannello a muro può essere quello del popup.** Nella pagina
  Clima, la riga «Come si vede» offre le azioni rapide, uguali al popup
  «Clima» della plancia: le linguette Freddo e Caldo, un tasto quadrato per
  stanza che accende coi passi rapidi di ogni unità scelti nella plancia
  principale (o spegne), e in Caldo la caldaia e le altre voci termiche col
  loro ON e OFF. Di serie restano le schede del clima di sempre.
- **Un pannello che perde ADB per un attimo non rovina più l'analisi (né
  l'installazione).** Se il collegamento di adb resta appeso («device
  offline») col pannello acceso — il Wi-Fi che si addormenta un attimo —
  l'add-on si stacca, si ricollega e riprova da solo. Prima un'analisi del
  Corridoio era quasi tutta «device offline», col pannello che dalla casa
  dava segni di vita ogni cinque secondi.

## 1.19.70

- **L'animazione d'avvio è il logo dell'accensione che gira.** Stesso
  fondo, stesso marchio, stessa scritta del logo che si vede appena acceso:
  cambia solo l'anello d'oro, che si mette a girare. Niente più bagliore,
  raggi ed entrata. E pesa un quarto: Android decodifica solo il riquadro
  col disegno, non lo schermo intero, e ha più processore per accendersi.
- **Nell'analisi, chi si apre prima della plancia.** Le app che Android
  avvia mentre l'animazione è ancora sullo schermo: dicono dove vanno i
  secondi fra «schermo pronto» e la fine dell'animazione.
- **Nell'analisi, cosa serve per GdAHome OS senza Android.** Solo lettura:
  kernel e driver del pannello (schermo, tocco, Wi-Fi, grafica), le
  partizioni con la loro misura e come si riavvia verso quella di ripiego.
  È il primo passo per provare un sistema tutto nostro sul pannello vero
  senza perdere Android.
- **L'accensione del pannello, tutta dello stesso colore.** Fra l'animazione
  d'avvio e la plancia lo schermo cambiava sei volte: lampo bianco, nero,
  «Riapro GdAHome tra 3…», l'attesa azzurra. Ora dall'animazione alla
  plancia è tutto blu notte: GdAHome Muro parte di quel colore e la sua
  attesa sul pannello è scura.
- **Niente più conto alla rovescia all'accensione.** GdAHome OS apriva
  GdAHome e poi, ad avvio finito, si rimetteva davanti e la riapriva dopo tre
  secondi: alcuni secondi e tre schermate in più. Ora non succede.

## 1.19.69

- **Il logo dentro boot, anche con l'impronta già vecchia.** Sul Salone
  l'impronta nella testata di `boot` non torna con nessuna ricetta sui dati
  di adesso, eppure il pannello si accende: il programma d'avvio non la
  controlla. Allora si scrivono i loghi e la testata resta com'è (l'impronta
  non tornava prima e non torna dopo). Copia di sicurezza, riletture e
  ripristino restano.

## 1.19.68

- **Il logo dentro boot: l'impronta Rockchip.** Sul Salone la copia di
  `boot` ora arriva intera, ma l'add-on si fermava (giustamente): l'impronta
  della testata non era quella di Android standard. Ora si provano sulla
  copia le ricette note (SHA-1 o SHA-256, testata v0, v1 o v2 con dtbo e
  dtb) e si scrive solo se una torna al byte con l'impronta che c'è; poi la
  si rifà con la stessa ricetta. Se nessuna torna, non si tocca niente e il
  messaggio dice com'è fatta la testata.

## 1.19.67

- **Il logo dentro boot: la copia arriva a pezzi.** Sul Salone la copia di
  sicurezza di `boot` (24 MB) si interrompeva sul Wi-Fi al 97% e il logo non
  si scriveva (giustamente: senza copia intera non si tocca niente). Ora la
  copia arriva a pezzi da 4 MB, ognuno con la sua impronta, e un pezzo
  interrotto si rimanda fino a tre volte.
- **Gli errori di adb dicono l'errore**, non l'avanzamento («[ 97%] …»).
- **Niente più barra della posizione del dito sopra la plancia.** L'opzione
  sviluppatore di Android che disegna «P: 0/1 dX dY…» in alto (sullo Shelly
  si era accesa) si spegne a ogni installazione e aggiornamento.

## 1.19.66

- **La WebView nuova si mette da sola sui display con Android 7.** Lo Shelly
  Wall Display ha la WebView 51, la plancia chiede la 108. L'add-on porta la
  WebView di Chromium 119 (libera, l'ultima per Android 7), firmata con le
  chiavi di prova pubbliche di Android: i display col sistema di prova
  («test-keys», come lo Shelly) la accettano sopra la loro, senza root.
  L'add-on guarda prima chi firma la WebView del pannello e prova quella con
  la stessa chiave; se è del produttore, lo dice. Dopo, GdAHome Muro si
  riapre e usa la WebView nuova. L'utente non fa niente.
- **Il logo GdAHome anche dove l'accensione lo prende davvero.** Sul Salone
  il logo era scritto nella partizione `resource`, ma il programma d'avvio
  dei Rockchip lo prende prima dall'immagine `boot`, che ha le sue risorse
  dentro: lì c'era ancora SONOFF. Ora il logo si scrive anche dentro `boot`,
  con la sua copia di sicurezza, ogni pezzo riletto, e l'impronta della
  testata rifatta. Un `boot` con un'impronta che non si sa rifare non si
  tocca; un errore a metà rimette `boot` identico a prima.
- **Shelly e display MediaTek: via le app di fabbrica inutili.** Collaudi,
  registro di debug, esploratore file, mappa Baidu, SIM, campioni: si
  spengono come le app inutili dei Sonoff. L'app Shelly, il termico e la
  connettività restano.
- **L'analisi dice chi ha firmato la WebView**: se è una chiave di prova
  pubblica di Android, una WebView nuova si potrà mettere senza root.

## 1.19.65

- **Shelly Wall Display: niente più app che si chiude da sola.** La WebView
  dello Shelly è troppo vecchia per la plancia, e su Android 7 la WebView sta
  dentro l'app: GdAHome Muro cadeva a ogni apertura. Ora l'app chiede prima
  ad Android che WebView c'è; sotto la 108 non apre la plancia e dice quale
  versione c'è e cosa fare.
- **La WebView si aggiorna da sola anche negli aggiornamenti**, non solo
  alla prima installazione: se quella del pannello è sotto la 108 e in
  `/share/gdahome-os/webview.apk` c'è quella da mettere, l'add-on la mette.
- **Chrome e la WebView in uso non si spengono mai** nell'installazione
  senza root: su Android 7 spesso è Chrome a fare da WebView.
- **La WebView si legge davvero nella verifica**: Android scrive la versione
  rientrata, e la ricerca voleva un solo spazio.
- **L'analisi gira anche senza root** (lo Shelly), con il motivo dei crash e
  lo stato della WebView.
- **Logo dell'accensione**: sul Salone il logo GdAHome adesso è scritto nella
  partizione `resource`, ma all'accensione esce ancora SONOFF. L'analisi
  legge anche le risorse dentro le immagini `boot` e `recovery`, per trovare
  da dove viene.
- **Musica: il riquadro della radio resta nello schermo.** Con lo schermo
  stretto o il testo grande «Cerca», le radio italiane e il piede uscivano
  dal bordo destro.

## 1.19.64

- **Il logo GdAHome si scrive anche sul Salone.** Il messaggio nuovo della
  1.19.63 ha detto il perché: «dd: conv option disabled». Il `dd` del
  pannello non conosce l'opzione per scrivere a metà della partizione, e si
  fermava senza scrivere niente: il disco non era mai cambiato. Ora, quando
  manca, si scrive in un altro modo che non tronca niente, provato prima su
  un file usa e getta: se la prova non torna, non si scrive.
- **GdAHome anche sui display con Android 7**, come lo Shelly Wall Display.
  GdAHome Muro e GdAHome OS adesso girano dal 7 in su: il limite dell'8
  veniva dalla pagina Salute del telefono, che sul pannello non c'è. In
  GdAHome OS la notifica del servizio usava una funzione che c'è solo
  dall'8, e sul 7 il servizio non sarebbe partito.
- **La WebView si legge anche su Android 7**, e si dice quale pacchetto la
  fa. Una WebView troppo vecchia per la plancia (sotto la 108) non è più
  «si aggiorna durante l'installazione» quando non c'era niente da mettere.
  Si può mettere l'APK di una WebView recente (per Android 7 la 119) in
  `/share/gdahome-os/webview.apk`: la verifica lo vede e l'installazione la
  mette, se Android la accetta.
- **Shelly Wall Display: la sequenza vera** per accendere l'ADB è
  H F H H F F F F. E nella verifica non c'è più la frase che diceva che il
  software del produttore si spegne tutto: l'app Shelly resta.

## 1.19.63

- **Il logo dell'accensione prova a scrivere anche dove il pannello non si
  lascia.** Sul Salone il logo GdAHome si scriveva ma rileggendolo non era
  lui: l'add-on rimetteva l'originale e si fermava. Se il kernel tiene la
  partizione del logo in sola lettura, ora la apre per la scrittura e poi la
  richiude com'era; un pezzo arrivato rovinato sul pannello si rimanda.
- **Quando la scrittura non torna, si sa perché.** Il messaggio dice cosa ha
  risposto la scrittura, se la partizione era in sola lettura e cosa dice il
  pannello della sua memoria. L'analisi, nella sezione del logo, dice se la
  partizione si lascia scrivere.

## 1.19.62

- **Com'è andato il logo dell'accensione, si vede.** Il logo GdAHome lo
  mette l'add-on da solo, ma quando non ci riusciva il perché restava
  nascosto: sul Salone e sul Corridoio era ancora quello SONOFF, senza una
  parola. Ora la riga del pannello in console dice «logo GdAHome», oppure
  «logo SONOFF: non cambiato» con sotto il motivo per intero.
- **«Riprova il logo GdAHome»** nel menu del pannello, quando l'ultimo
  tentativo è andato male.
- **L'analisi ha la sezione «Il logo GdAHome, detto dall'add-on»**: l'esito
  dell'ultimo tentativo, l'ora e i loghi lasciati com'erano, col perché.

## 1.19.61

- **Il logo GdAHome all'accensione adesso funziona.** Sul Salone si fermava
  con «Qualcosa non ha funzionato»: la copia di sicurezza della partizione
  stava in una cartella che solo il root può leggere, e `adb` la scarica
  senza root. Ora passa da `/data/local/tmp` e da lì se ne va. Non era stato
  scritto niente: la copia viene prima di ogni scrittura.
- **Il logo non è una scelta.** Si mette da solo su ogni pannello con
  GdAHome OS: dopo l'installazione, dopo ogni aggiornamento e al giro degli
  aggiornamenti; se c'è già non si riscrive. Nel menu resta solo «Logo
  capovolto: giralo», per il verso. «Rimetti il software Sonoff» rimette
  prima anche il logo SONOFF, dalla copia.
- **«Aggiorna il software» nel menu del pannello**, per non aspettare il giro
  automatico: nella console, e anche sul pannello stesso, nel menu di lato
  sotto «Informazioni», accanto a «Riavvia il pannello». L'aggiornamento lo fa
  l'add-on, e l'app si riapre da sola.
- **Il tasto della luce si riempie giusto.** Al tocco di una luce spenta
  compariva prima una striscia gialla in fondo, sotto «Spenta», e il tasto si
  riempiva solo quando rispondeva la casa; spegnendola restava scritto
  «Accesa» sul tasto già spento. Ora il tasto sa anche da spento fin dove si
  riempirà, e la scritta cambia insieme al colore.
- **Tutti i tasti luce della plancia a muro sono uguali.** Una luce col
  disegno (o la foto) scelto in configurazione usciva ancora come riquadro con
  l'immagine e l'interruttore piccolo; ora è la stessa tessera «tutta tasto»
  delle altre, su ogni schermo (pannello, tablet, browser), col disegno come
  fondo: spenta il disegno è spento, accesa ci sale sopra l'ambra fin dove è
  la luminosità.
- **Le tessere col disegno sul pannello avevano perso lo stile**: la pagina
  leggera del pannello (1.19.59) non caricava il foglio dei riquadri con
  l'immagine. Ora lo carica.
- **Sui tasti delle luci niente più «Spenta»/«Accesa».** Sull'86, sotto un
  nome su due righe, la parola usciva dal tasto. Lo stato lo dice il colore,
  e la luminosità il riquadrino in alto; la parola resta solo per «Non
  trovata».
- **Il logo anche sul Corridoio (86).** Le sue immagini SONOFF hanno
  tavolozze più corte (239 e 210 colori) e tre sono la stessa icona girata di
  un quarto: prima si sarebbero scartate senza dirlo. Ora il disegno GdAHome
  si porta al numero di colori dello stampo, e ogni icona girata riceve il
  logo girato allo stesso modo. Se nessun logo si sa riempire, la console lo
  dice invece di dire «fatto».
- Se il logo non va, la console dice il perché vero, non «Qualcosa non ha
  funzionato».
- **La prossimità nell'analisi.** GdAHome Muro scrive nel registro le misure
  del sensore (al più una ogni due secondi) e ogni «vicino»/«lontano» col
  fondo che ha imparato; l'analisi le mostra nella sezione «La prossimità».
  Serve a capire perché un pannello non va a riposo.

## 1.19.60

- **Il logo GdAHome all'accensione.** Il logo SONOFF che compare appena si
  accende il pannello, prima di Android, lo disegna il bootloader da quattro
  immagini nella partizione «resource». Nel menu di ogni pannello ci sono
  tre voci nuove: «Logo GdAHome all'accensione», «Logo capovolto: giralo» (se
  al riavvio esce a testa in giù) e «Rimetti il logo SONOFF». Nella stessa
  partizione c'è l'albero dei dispositivi, senza il quale il pannello non
  parte: per questo prima si fa una copia della partizione (sul pannello e in
  `/share/gdahome-os/logo-dell-accensione/`, controllata da tutte e due le
  parti), poi si scrivono solo le immagini dei loghi, lunghe al byte come
  quelle di SONOFF, e ogni scrittura si rilegge dal disco; se non torna, si
  rimette subito l'originale. Un logo che non è né quello di SONOFF né il
  nostro non si tocca.
- **Il registro del pannello dice quando la plancia si vede** anche quando lo
  dice la pagina stessa, non solo alla scadenza del velo: l'analisi trova il
  momento esatto.

## 1.19.59

- **Il pannello riceve solo la sua plancia.** Al pannello a muro l'add-on
  serviva la plancia del telefono per intero — l'Energia coi grafici, gli
  editor della Configurazione, l'assistenza, le Segnalazioni, la Salute, la
  Casa 3D — per poi coprirla col pannello: dodici megabyte di codice da
  leggere ad ogni accensione, per disegnare sotto un coperchio. Adesso il
  pannello chiede una pagina sua, `muro.html`, con dentro il pannello, il suo
  menu di lato e le fondamenta che usano (la lingua, il tema, il filo con la
  casa, gli stati in diretta): **2,8 MB invece di 12**. Il resto non è
  spento: non c'è proprio, e il pannello non lo scarica. Provato in Chromium
  con la CPU rallentata sei volte: il pannello compare in 3,4 secondi invece
  di 12,6, con meno della metà della memoria, e le pagine sono identiche a
  prima pixel per pixel. Un add-on di ieri non ha la pagina del muro, e
  l'app del pannello apre quella intera come sempre.
- **Sul pannello la configurazione non si apre più.** Il dito tenuto
  sull'orologio (o il PIN giusto) apriva l'editor della plancia; adesso apre
  il menu di lato, che è l'unico menu del pannello. La plancia del pannello
  si sceglie e si configura dall'add-on.
- **Anche la plancia del telefono pesa meno in italiano.** L'indice che
  traduce l'italiano del guscio nelle altre lingue (mezzo megabyte) si
  scarica solo dove serve, e in italiano la passata di traduzione non
  percorre più la pagina a ogni cambio di stato.
- **«Riavvia» riavvia davvero.** Il tasto mandava il riavvio al pannello e
  taceva qualunque errore: la console diceva «si sta riavviando» a un
  pannello acceso da dodici ore. Ora si prova il modo più diretto di Android,
  poi gli altri due, e si guarda che il pannello si sia spento o sia
  ripartito; se resta acceso come prima, o non risponde, la console lo dice.
- **L'analisi disegna i loghi dell'accensione.** Nella partizione del logo
  SONOFF ci sono quattro immagini (750×1334 e 750×750, non compresse, a 256
  colori): l'analisi le disegna a caratteri, per sapere qual è quella che si
  vede e in che verso è, e dice come è girato lo schermo. Sempre solo
  lettura: serve a scrivere un logo GdAHome della stessa forma al suo posto.

## 1.19.58

- **L'analisi misura l'avvio della plancia passo per passo.** Sul Salone,
  dall'app che parte alla plancia che si vede passano 32–35 secondi anche con
  la plancia già sul pannello. L'app del pannello ora scrive nel registro
  quando il suo servitore è pronto, quando la pagina comincia e quando è
  caricata: si vede dove se ne va il tempo.
- **L'analisi legge la tabella della partizione del logo SONOFF** (la
  «resource» dei Rockchip): ogni pezzo col suo posto e la sua misura, e per
  le immagini larghezza, altezza e formato. Solo lettura: serve a preparare
  un logo GdAHome della stessa forma.

## 1.19.57

- **La ricarica notturna riparte se si interrompe, e si ferma sempre
  all'ora stabilita.** Prima un'auto staccata anche un attimo chiudeva la
  notte (e non ripartiva più), e una modalità cambiata durante la notte la
  faceva da parte (e alle 5 non si fermava più). Ora, dentro la fascia:
  - se evcc cambia modalità, la casa rimette Veloce (al più ogni due minuti,
    al più sei volte a notte);
  - se l'auto si stacca, la notte resta aperta: rimessa la spina, riparte;
  - se l'auto è collegata ma ferma, con la batteria sotto il limite, dopo
    cinque minuti la si sveglia (al più due volte a notte);
  - se la ricarica la avvii tu a mano, all'ora stabilita si ferma lo stesso;
  - se la batteria è al limite, non si fa niente.
- **Via la striscia chiara di lato sul pannello a riposo.** La cattura dello
  schermo del Salone l'ha trovata: una colonna di un pixel col colore dello
  sfondo chiaro della pagina, rimasta scoperta sul bordo sotto il riposo
  nero. A riposo ora anche il fondo della pagina è scuro.
- **Il pannello del Corridoio va di nuovo a riposo.** Il suo sensore di
  prossimità non dice 0 o 1 come quello del Salone: dà una misura che non va
  mai a zero (12, 14, 18… a stanza vuota), e l'app la leggeva come «c'è
  sempre qualcuno». Ora, se il sensore misura, l'app impara il suo valore a
  stanza vuota e «vicino» è uno scarto netto sopra quello.
- **I nomi delle luci si leggono tutti.** Sul pannello piccolo «Lampadario
  Cucina» e «Corridoio Bagno» finivano coi puntini: ora il nome va su due
  righe.
- **L'analisi prova la rete con pacchetti più piccoli** quando verso il
  pannello va lenta: sul Corridoio arrivano 0,07 MB/s e si perdono i
  pacchetti grandi, ed è per questo che la plancia ci mette più di un minuto
  ad apparire dopo un aggiornamento (79 secondi misurati).
- L'analisi, nella parte «Avvio», mostra le righe più recenti dell'app (prima
  si fermava alle prime e tagliava quelle che servono).

## 1.19.56

- **All'accensione la plancia arriva prima.** Dall'analisi del Salone,
  Android è pronto in 32 secondi; poi GdAHome OS disegnava la sua schermata
  (4 secondi, a pannello appena acceso), aspettava ancora mezzo secondo e
  solo dopo apriva GdAHome. Ora apre GdAHome per prima cosa, e la sua
  schermata si prepara dietro.
- **Via anche mosquitto, il server MQTT di Sonoff.** Sul Corridoio girava
  ancora, dalla stessa cartella di zgateway: la pila Zigbee di Silicon Labs
  che Sonoff usa per il suo gateway. Ora la cartella va da parte tutta, coi
  suoi programmi fermati prima (ritocco 7). «Rimetti Sonoff» la rimette, e
  rimette le cose all'indietro: la cartella prima del suo file.
- **Fra i programmi che partono all'avvio non c'è più niente di Sonoff**
  (sul Salone, e sul Corridoio con questa versione): restano Android, i pezzi
  della scheda Rockchip e GdAHome.
- **L'analisi dice quando la plancia si vede**, accanto ai passi
  dell'accensione: si sa quanto del minuto d'avvio è della plancia.
- **L'analisi fotografa i bordi dello schermo**: per la striscia chiara sul
  lato del Salone a riposo. Nella pagina della plancia non c'è (lo schermo
  di riposo la copre fino all'ultimo pixel): se non c'è nemmeno nella
  cattura di Android, è il vetro o la luce dello schermo.

## 1.19.55

- **Sul pannello a muro niente tasto dell'assistente.** Il cerchio blu in
  basso a destra galleggiava sopra le luci: sul pannello non c'è più.
- **La luce toccata cambia colore all'istante.** Prima la card cambiava col
  disegno di tutto il pannello, fatto dentro il tocco: un paio di decimi su un
  NSPanel. Ora il comando parte, la card cambia colore subito e il resto si
  ridisegna al fotogramma dopo.
- **L'avvio del 120 a schermo intero.** Il 120 sta in orizzontale, e la sua
  animazione d'avvio era disegnata in verticale: si vedeva una fascia
  stretta al centro, tagliata. Ora è orizzontale, e più leggera (15
  fotogrammi al secondo invece di 25, un giro più corto): mentre Android si
  accende ruba meno processore. Arriva anche sui pannelli già installati
  (ritocco 6).
- **L'analisi dice cosa parte all'avvio**, tutto: i servizi del sistema col
  loro stato, i file che li dichiarano, le partizioni Sonoff montate, i
  programmi che girano e le app che si svegliano da sole; quanto ci mette
  Android ad accendersi e l'app a comparire; e cosa c'è nella partizione del
  logo SONOFF (solo letta). Serve a togliere quello che è di Sonoff nome per
  nome.
- **L'analisi guarda il bordo destro della plancia**: cosa c'è negli ultimi
  pixel, per trovare chi disegna la striscia chiara che si vede sul Salone a
  riposo.
- **Le feste costano meno al pannello.** Le decorazioni restano com'erano e
  partono l'8 dicembre. Se è il periodo delle feste la
  plancia se lo chiedeva di continuo — per ogni disegno, per ogni luce, per
  la luce dello schermo — e dal microscopio era diventata la prima funzione
  del Salone. Ora la risposta vale per il minuto in cui è stata data (a
  mezzanotte cambia comunque).

## 1.19.54

- **Sul pannello a muro la Salute e Strava non ci sono più, nemmeno dentro la
  plancia.** L'app del pannello la Salute non l'aveva già, ma la plancia —
  che è la stessa pagina del telefono — continuava a cercare passi e battiti
  fra tutte le entità di casa a ogni cambio di stato: dal microscopio sul
  Salone era la funzione più cara. Ora l'app del pannello lo dice alla
  plancia, e la plancia non la cerca nemmeno. Sul telefono resta com'è; e lì,
  a pagina chiusa, la Salute si rifà al più ogni dieci secondi.
- **Il riposo del pannello** (l'orologio che si sposta) faceva impaginare
  tutta la pagina a ogni cambio di stato per misurarsi. Ora si rimisura solo
  se qualcosa è cambiato davvero, o lo schermo.

## 1.19.53

- **La luce toccata cambia subito sul pannello.** Lo stato di quello che hai
  appena comandato non aspetta più il mezzo secondo del gruppo né il disegno
  di tutta la plancia: per quindici secondi passa davanti a tutto. E la
  plancia lavora meno a ogni cambio di stato: la ricerca dei sensori delle
  bollette, la funzione più cara sul pannello, ora costa un terzo, e quasi
  niente quando si ripete.
- **Via anche NSPanelTools e Fully Kiosk.** Sul Corridoio erano rimaste perché
  Android rifiutava di disinstallarle, e la pulizia non se ne accorgeva. Ora,
  se Android rifiuta, l'add-on le ferma, le spegne e cancella il loro
  pacchetto: al prossimo riavvio non ci sono più. Restano salvate, e
  «Rimetti Sonoff» le rimette.
- **Via zgateway, il gateway Zigbee di Sonoff.** Non è un'app: lo lanciava il
  sistema all'accensione, prima di Android, e teneva occupato il chip Zigbee
  del pannello. Ora si ferma e si mette da parte.
- **Via le altre app inutili** rimaste su Salone e Corridoio: i collaudi della
  scheda Rockchip, i browser di prova, il lettore video, F-Droid e Termux. Il
  programma del root non si tocca mai.
- Arriva anche sui pannelli già installati, al prossimo aggiornamento
  (ritocco 5).
- **L'analisi** dice com'è il collegamento Wi-Fi (velocità in entrata e in
  uscita, pacchetti rifatti e persi), se un programma Sonoff gira ancora e
  chi è amministratore del dispositivo; «Fili al lavoro» ha il tempo che le
  serve.

## 1.19.52

- **L'animazione d'avvio scrive «GdAHome»**, con le sue maiuscole e col
  carattere dell'app (era «GDAHOME»). Arriva anche sui pannelli già
  installati: al prossimo aggiornamento (ritocco 4) l'add-on la rimette se
  quella sul pannello è un'altra.
- **L'analisi elenca le app rimaste e le partizioni**: le app che non sono
  di Android, col posto dove stanno, e chi è amministratore del dispositivo
  (sul Corridoio era rimasta «NSPanelTools»); e le partizioni, per il logo
  SONOFF che compare all'accensione prima di Android.
- **L'analisi guarda dentro la plancia**: «La plancia al microscopio» — per
  otto secondi, sul pannello vero, quanto il filo della pagina è occupato
  (script, stili, impaginazione) e le funzioni che si prendono il tempo.
  «Clicco, dopo un po' la luce si accende e dopo cambia stato»: il tocco
  arriva tardi se quel filo è preso, e così si vede da chi.
- **Il menu del pannello è fatto per il pannello**: sul muro restano la
  Plancia e le Notifiche (il campanello), e arriva il gruppo «Pannello», con
  lo stesso stile del menu di sempre:
  - **Wi-Fi**: la rete, il segnale e la velocità; «Cambia rete» apre la
    scelta delle reti di Android;
  - **Schermo**: la luminosità e quella automatica (l'add-on dà all'app il
    permesso di scriverla al prossimo aggiornamento del pannello);
  - **Suono**: il volume;
  - **Zigbee**: il chip del pannello come coordinatore, acceso e spento da
    qui; l'add-on trova da solo la sua porta seriale e lo mette in rete per
    ZHA (`socket://`) e Zigbee2MQTT (`tcp://`, `ember`). Come router arriverà
    dopo: va riprogrammato il chip;
  - **Informazioni**: modello, Android, indirizzo, e «Riavvia il pannello».
    Abbinare telefoni, acquisti, navigatore, salute e diagnostica dell'app sul
    pannello non ci sono più.
- **Fra i telefoni collegati i pannelli si chiamano col loro nome**
  («Salone», «Corridoio»), non col modello della scheda («px30_evb»), e con
  la versione dell'app del pannello, non quella dell'app del telefono da cui
  nasce («app 1.19.32»). Rinominare il pannello rinomina anche lui.
- **L'analisi del pannello non cade più a metà**: con la misura della rete
  dura un paio di minuti, e la richiesta della console tenuta aperta tanto
  cadeva per strada («Failed to fetch»). Ora parte in sottofondo, e la
  console chiede a che punto è ogni tre secondi, coi secondi passati.
- **«Fili al lavoro» trova davvero la WebView**: il suo processo ha un nome
  lungo (`com.android.webview:sandboxed_process0:…`), e la ricerca per nome
  esatto non lo trovava.

## 1.19.51

- **L'86 si installa anche con /system pieno**: la sua partizione di sistema
  è piena fino all'ultimo byte, e l'installazione si fermava con «mkdir:
  /system/gdahome-removed: No space left on device». Le app Sonoff tolte si
  mettevano da parte dentro /system stesso, e non liberavano niente. Ora
  vanno in /data (`/data/gdahome-removed-system`): /system si libera, e
  GdAHome OS ci sta. «Rimetti Sonoff» prima toglie GdAHome e poi le
  rimette, da /data o da /system per i pannelli installati prima.
- **Il Wi-Fi del pannello non va più in risparmio**: col risparmio
  energetico la radio dorme fra un segnale del router e l'altro, e quello
  che il pannello riceve arriva a scatti (le app da installare a 0,1 MB/s,
  mentre nell'altro verso si andava a 0,5; il ping fra 9 e 46 ms). Un
  pannello è sempre attaccato alla corrente: l'add-on spegne il risparmio
  prima di ogni installazione, aggiornamento e copia, e l'app del pannello
  lo tiene spento finché gira (`LaReteSveglia`). Sul telefono no.
- **L'analisi misura la rete nei due versi**: 3 MB verso il pannello e dal
  pannello, prima col Wi-Fi com'è e poi col risparmio spento, e il ping coi
  pacchetti grandi (una MTU sbagliata fra la macchina di Home Assistant e
  la rete fa passare i piccoli e fermare i trasferimenti).
- **«Fili al lavoro» trova anche la WebView** (prima cercandola trovava lo
  script stesso).

## 1.19.50

- **L'app del pannello pesa 26 MB invece di 103**: era costruita con tutto
  quello del telefono — il navigatore (mappe, dati di colonnine, ZTL e
  autovelox, Android Auto, Bluetooth), il lettore di QR code, la salute,
  l'orologio — che a muro non serve. Ora si costruisce senza
  (`app/strumenti/app-del-muro.mjs`, e `src/muro` nella parte Android), e una
  volta per processore: 64 bit per gli NSPanel e quasi tutti i display, 32
  bit per chi sa fare solo quelli. L'add-on manda a ogni pannello la sua.
  Sul Wi-Fi lento dell'86 sono quattro volte meno dati a ogni installazione
  e aggiornamento.
- **L'analisi dice dove va il processore, filo per filo**: otto secondi di
  misura su GdAHome Muro e sulla WebView, mentre si usa il pannello. Serve a
  capire se la plancia pesa per Flutter che la ridisegna o per altro.

## 1.19.49

- **La copia in sottofondo lascia la linea all'installazione**: sull'86,
  dopo l'aggiornamento dell'add-on, la copia di sicurezza ripartiva verso
  Home Assistant mentre si installava, e l'app GdAHome Muro arrivava a
  0,1 MB/s. Ora un lavoro sul pannello (installazione, aggiornamento,
  ritorno a Sonoff) mette in pausa la copia, che riparte da sola a lavoro
  finito, senza contarlo come un tentativo andato male.
- **Una copia a metà non resta in «gdahome-os»**: se non arriva intera, la
  sua cartella su Home Assistant si toglie.

## 1.19.48

- **Un pannello in errore si riprova**: dopo un'installazione andata male
  la riga non aveva nessun tasto, e «Aggiungi un pannello» con lo stesso
  indirizzo rispondeva che era «già GdAHome». Ora c'è «Riprova
  l'installazione», e la verifica lo lascia passare.
- **L'errore dice il perché**: «Qualcosa non ha funzionato» ora porta tra
  parentesi la causa vera (intera nel registro dell'add-on), e si segna sul
  passo dove è successo, non sempre sulla «Verifica».
- **L'installazione non resta ferma su «Installo l'app GdAHome Muro…»**:
  l'app, GdAHome OS e l'animazione d'avvio vanno sul pannello per la strada
  diretta, con la barra, come negli aggiornamenti (prima con `adb`, lento e
  muto sul Wi-Fi dell'86).
- **Il nuovo tentativo riusa la copia di sicurezza di prima**: quella
  fatta prima dell'errore è il sistema com'era; rifarla poteva fotografare
  un sistema già cambiato a metà, e sovrapporsi a quella in viaggio verso
  Home Assistant.
- **Se la copia sul pannello inciampa**, l'installazione non si ferma: va
  con la copia per la rete.
- **Il tasto e la barra dell'installazione restano nella scheda**: sul
  telefono il tasto lungo non andava a capo e usciva dal bordo, con la barra.

## 1.19.47

- **La copia di sicurezza non si aspetta più**: invece di mandarla subito
  per il Wi-Fi (sull'86, mezz'ora e più), l'add-on la fa sul pannello
  stesso, da memoria a memoria, in un minuto o due, e poi installa subito.
  Il paracadute c'è già prima di toccare il sistema. La copia va su Home
  Assistant dopo, in sottofondo, con GdAHome già acceso: la riga del
  pannello la mostra con la sua barra, e quando è arrivata (stessa impronta
  MD5) si cancella dal pannello. Se il pannello si riavvia o si spegne a
  metà, riprende da solo. Senza un paio di GB liberi sul pannello si va come
  prima, per la rete; la verifica lo dice.

## 1.19.46

- **La copia di sicurezza la comprime il pannello, prima di spedirla**: su un
  pannello col Wi-Fi lento (l'86 a 0,5 MB/s anche sulla strada diretta) il
  limite era il filo, e sul filo passava la partizione intera, per lo più
  vuota. Ora, se il pannello sa comprimere, comprime lui (`gzip -1`): la
  `oem` da 256 MB diventa pochi MB, la `system` molto meno di 1,5 GB.
  L'impronta MD5 si controlla sui dati scompattati: la copia resta
  l'immagine com'era sul pannello. La barra dice «diretta, compressa».
- **Stanze: entrare in un elettrodomestico non lo accende più**: toccando la
  riga della cappa (o del forno) si apriva la sua pagina simulando un tocco
  sulla scheda, e su quella scheda il tocco è l'interruttore: si entrava e si
  accendeva. Ora si apre il dettaglio senza comandare niente; una luce si
  apre col suo tasto «apri», non con la levetta.

## 1.19.45

- **Le copie col pannello tornano veloci**: quando la copia diretta non
  riusciva una volta sola, l'add-on se lo ricordava per tutti i pannelli e
  fino al riavvio, e da lì ogni copia andava col vecchio adb a 0,4 MB/s. Ora
  lo ricorda solo per quel pannello e per quella copia, e la riprova alla
  copia dopo. La barra dice se va «diretta» o «via adb».
- **Anche quello che si manda al pannello viaggia diretto**: l'app del
  pannello e GdAHome OS non passano più da `adb push` (meno di 1 MB/s su
  Android 8), ma dalla stessa connessione diretta della copia, con adb come
  riserva; e sul pannello si guarda che siano arrivati interi.
- **L'app del pannello più piccola**: costruita solo per i processori dei
  pannelli (ARM), senza la parte per i PC che pesava un terzo.
- **Il riposo del pannello non lavora più di notte**: con la plancia leggera
  il cielo e la neve del riposo sono un'immagine ferma; e dove si muovono, il
  giro si sveglia cinque volte al secondo, non sessanta.

## 1.19.44

- **Il pannello molto più svelto: la plancia non lavora più sotto il muro.**
  L'analisi del pannello ha mostrato la plancia che usava più di un core
  intero: sotto il muro, che non la lascia vedere, la plancia principale si
  ridisegnava a ogni aggiornamento di Home Assistant (i riquadri della Home,
  le persone, l'assistente). Ora si ferma finché il muro la copre, e riparte
  quando il muro si toglie. La rete era a posto: dentro casa, 23 ms.
- **Pulizia totale**: sul pannello resta solo quello che serve ad Android e a
  GdAHome. Anche le app aggiunte a mano (come quella di Home Assistant,
  trovata su un pannello) si salvano e si tolgono; «Rimetti» le riporta. I
  pannelli già installati si puliscono da soli al giro degli aggiornamenti.
- **Non solo NSPanel: Shelly Wall Display e display Android.** L'add-on
  riconosce il pannello e sceglie la strada:
  - con root e il sistema scrivibile, come sull'NSPanel: copia di
    sicurezza, software di fabbrica messo da parte, GdAHome OS nel sistema;
  - senza root (lo Shelly, tanti tablet): il software del produttore si
    copia su Home Assistant e si spegne — launcher, app inutili e aggiunte —
    e gira solo GdAHome. Sullo Shelly la sua app resta accesa per i relè e i
    sensori.
    Nella console ci sono le istruzioni per accendere l'ADB su ciascuno.
- **«Togli dall'elenco» riporta prima il pannello com'era**: su un pannello
  con GdAHome rimette il software originale e solo dopo lo toglie. Per un
  pannello perso o rotto c'è «Togli solo dall'elenco», con l'avviso.
- **La prossimità al contrario vale solo sull'NSPanel**: su uno Shelly o un
  altro display il sensore si legge come vuole Android.

## 1.19.43

- **Pannelli a muro, l'aggiornamento con la barra**: «App GdAHome Muro» e
  «GdAHome OS» restavano su un cerchio che gira per minuti. Ora l'add-on
  copia il pezzo sul pannello guardando quanto è arrivato — MB, velocità e
  quanto manca — e poi lo installa; la pulizia dice i secondi, e ogni passo
  finisce con «Fatto». Se un pezzo non si installa, si legge il perché.
- **«Controlla il pannello» non dice più «ADB spento» a vuoto**: un rifiuto
  si riprova per qualche secondo prima di dirlo, e il messaggio dice la
  prima cosa da guardare, l'indirizzo: il router può aver dato al pannello
  un indirizzo nuovo, e a quello vecchio adesso c'è un altro apparecchio.
  Un indirizzo che è già un pannello GdAHome si dice, invece di
  reinstallarlo.
- **La verifica non chiede più 2-4 GB per la copia**: era rimasto il conto
  di quando si copiavano tutte le partizioni. Ora si salvano solo system e
  oem, compresse: poche centinaia di MB, e fino a ~2 GB solo mentre si copia.
- **L'analisi dice da che strada il pannello parla con la casa**: dentro
  casa, o da fuori passando dal centralino (che allunga ogni comando).
- **Una cifra sbagliata nell'indirizzo si vede**: «192.198.1.120» al posto
  di «192.168.1.120» diceva solo «non risponde». Ora la console dice che
  l'indirizzo è fuori dalla rete di casa e propone quello probabile.
- **Il pannello torna a parlare italiano**: nella 1.19.42 GdAHome Muro
  prendeva la lingua di Android, come il telefono, e un NSPanel esce di
  fabbrica con Android in inglese: la plancia era passata all'inglese. Sul
  pannello la lingua è di nuovo quella della casa.
- **Analisi hardware**: «Chi usa il processore» ora funziona anche su
  Android 8.1 (`dumpsys cpuinfo`), e c'è il tempo di risposta fra il pannello
  e Home Assistant, per capire se un comando che tarda è la rete o il
  pannello. La console mostra la versione vera dell'app del pannello.

## 1.19.42

- **Pannelli a muro, la copia di sicurezza non riempie più Home Assistant**:
  si salvavano tutte le partizioni del pannello, circa 3,5 GB, anche quelle
  che l'installazione non tocca. Ora si salva solo quella di sistema, l'unica
  che si modifica e l'unica che serve per recuperare un pannello che non si
  accende più; e la si salva compressa (`system.img.gz`), così lo spazio vuoto
  dell'immagine non occupa posto. L'impronta MD5 resta quella dell'immagine
  com'era sul pannello.
- **Pannelli a muro, all'avvio GdAHome e non più Sonoff**: Sonoff tiene la
  sua animazione d'avvio nella partizione `oem`, che Android 8.1 guarda prima
  di quella di sistema, dove si metteva la nostra. Ora l'installazione apre
  anche `oem`, mette da parte la loro animazione e toglie le app Sonoff che
  stavano lì. «Rimetti Sonoff» rimette tutto, e la copia di sicurezza ora
  comprende anche `oem` (quasi vuota: compressa occupa poco).
- **Pannelli a muro, l'abbinamento si controlla davvero**: l'installazione
  diceva «fatto» appena il foglietto era sul pannello. Se GdAHome Muro non
  riusciva a leggerlo, il pannello chiedeva il codice e nessuno sapeva
  perché. Ora l'app scrive com'è andata, e dopo il riavvio l'add-on aspetta
  che il pannello entri nella casa. Se non entra lo dice col perché, e se
  l'app non si è aperta la riapre.
- **I pannelli già installati si sistemano da soli**: al giro degli
  aggiornamenti (due minuti dopo l'avvio dell'add-on, poi ogni sei ore) un
  pannello installato prima toglie quello che resta di Sonoff. Se non è mai
  entrato nella casa, si riabbina nel suo stesso posto. Non serve
  reinstallare niente. Nella console c'è anche il tasto «Riprova
  l'abbinamento».
- **Ogni passo dell'installazione dice a che punto è**, con la sua barra.
- **Il pannello più veloce**: GdAHome Muro usava le impostazioni di un
  telefono di oggi. Sul pannello ora la plancia è sempre leggera, senza vetri
  sfocati e senza animazioni continue. Il riquadro della plancia lo disegna
  Flutter invece della «composizione ibrida», che prima di Android 10 copia
  ogni fotogramma avanti e indietro dalla scheda video e rallentava anche i
  comandi. Le due voci nelle impostazioni dell'app, sul pannello, sono ferme.
- **Il sensore di prossimità del pannello funziona**: il Sonoff NSPanel Pro
  dice 1 quando c'è qualcuno e 0 quando non c'è nessuno, il contrario di
  come fanno gli altri apparecchi Android. L'app lo leggeva alla maniera di
  Android, e il pannello non si accorgeva mai di chi si avvicinava. L'analisi
  del pannello ora mostra anche i sensori.
- **Il pulsante luce nuovo sulla plancia a muro**: la tessera intera è il
  pulsante. Un tocco accende e spegne, il dito tenuto apre la finestra della
  luce. Accesa si riempie d'ambra; una luce dimmerabile si riempie con la
  sua luminosità, scritta in grande, e trascinando il dito sulla tessera la
  si regola (su e giù, o da sinistra a destra nelle pagine che scorrono).
  Niente più interruttore piccolo nell'angolo.
- **Il pannello ancora più svelto**: il processore non scende più sotto due
  terzi della sua frequenza e la scheda video sta alla sua velocità piena,
  così il primo tocco e il primo scorrimento non aspettano che il chip si
  svegli; le transizioni fra finestre di Android sono spente; la WebView
  disegna sulla scheda video anche dove Chromium non lo farebbe. Resta dopo
  il riavvio, i pannelli già installati lo ricevono da soli al giro degli
  aggiornamenti, e «Rimetti Sonoff» lo toglie. GdAHome OS non tiene più
  accesi i sensori né il suo giro ogni due secondi quando nessuno li usa.
- **Niente più «Di chi è questo telefono?» sul pannello**: un pannello non è
  un telefono, e a chi appartiene l'ha già detto l'add-on abbinandolo.
- **«Analisi hardware» mostra il risultato**: prima il tasto la chiedeva e la
  risposta non compariva da nessuna parte. Ora si apre una scheda con
  processore, memoria, temperatura, chi usa il processore, quanti fotogrammi
  vanno a scatti, rete, abbinamento e animazione d'avvio, col tasto «Copia».
  «Riavvia» dice che il pannello si sta riavviando.

## 1.19.41

- **Pannelli a muro, la copia di sicurezza veloce**: andava a 0,3 MB/s. Non
  era la rete: adb di Android 8 manda un pacchetto e aspetta la conferma
  prima del successivo, e su un pannello lento a rispondere (l'86 rispondeva
  in 2 secondi) va a passo d'uomo. Ora i dati arrivano su una connessione
  diretta fra pannello e add-on, che tiene in viaggio molti pacchetti e va
  alla velocità del Wi-Fi; adb serve solo per i comandi. Se il pannello non
  ha `nc` si torna al modo di prima. L'impronta MD5 resta la garanzia.
- **Quanto manca**: la copia dice anche «mancano ~N min».
- **«adb non parte (ADB server didn't ACK)»**: con la rete di Home Assistant
  l'add-on usava la porta di adb di tutta la macchina (5037), che un altro adb
  di casa può occupare. Ora ha la sua (5137); se il server non parte riprova
  da capo una volta, e l'errore porta la riga del registro di adb.

## 1.19.40

- **Pannelli a muro, una ricerca alla volta**: mentre si aggiunge un pannello
  la console cercava in rete ogni 4 secondi, ma una ricerca dura fino a un
  minuto: se ne accumulavano a decine, il conteggio arrivava a «500 di 254» e
  centinaia di connessioni intasavano adb mentre copiava il pannello. Ora la
  ricerca successiva parte solo dopo la fine della precedente, il ponte ne fa
  una sola alla volta, e durante un'installazione non cerca proprio.
- **La copia di sicurezza mostra che va avanti**: «oem · 120 MB di 256 MB ·
  4,2 MB/s», con la barra che segue i byte copiati; e mentre il pannello
  calcola l'impronta di una partizione lo dice.
- **Una copia ferma non resta ferma**: se per 90 secondi non arriva niente si
  riprova, poi si passa al piano B, invece di aspettare mezz'ora.
- **I pannelli a muro anche dal telefono**: sul telefono la console non ha le
  linguette, e la sezione dei pannelli non si raggiungeva. Ora nella Casa c'è
  la mattonella «Pannelli a muro», che durante un'installazione dice il passo
  e a che punto è.

## 1.19.39

- **Pannelli a muro, la copia di sicurezza regge su un pannello vero**: sul
  NSPanel la fine dell'uscita a volte si perde («STSN incompleta, 257514 byte
  su 262144»). Ora dopo ogni partizione arriva una coda di riempimento che si
  perde al posto dei dati; se non basta si riprova, e poi si copia la
  partizione in un file sul pannello e la si scarica con `adb pull`. Una copia
  vale solo se dimensione o impronta del pannello la confermano: mai più copie
  vuote prese per buone.
- **L'installazione arriva in fondo davvero**: il foglietto dell'abbinamento
  arriva come file e la cartella dell'app GdAHome Muro resta dell'app; dopo il
  riavvio l'add-on aspetta il pannello, rende GdAHome OS la schermata home e
  controlla che ci sia. Al pannello arriva anche l'indirizzo per entrare da
  fuori casa.
- **La ricerca si vede**: un riquadro con la barra che si riempie e «120 di
  254 indirizzi controllati · trovati 1»; anche il controllo del pannello ha
  il suo riquadro.
- **Lo spazio per la copia su Home Assistant si misura** anche prima della
  prima copia (diceva «non misurato»).

Provato per intero su un pannello simulato con adb vero, che perde la fine
dell'uscita come il 120: verifica, copia (identica all'originale), rimozione
di Sonoff, installazione, abbinamento, riavvio, «Rimetti Sonoff» e
aggiornamenti.

## 1.19.38

- **Pannelli a muro, la copia di sicurezza si fa davvero**: l'installazione si
  fermava su «Questo add-on non può scrivere la copia di sicurezza» (prima di
  toccare il pannello). Ora ogni partizione arriva in streaming nella cartella
  condivisa di Home Assistant, in `gdahome-os/<pannello>-<data>/`, e vale solo
  se byte e impronta MD5 tornano con quelli del pannello; accanto ci sono
  `MD5SUMS` e `info.json`. Prima di cominciare si controlla che su Home
  Assistant ci sia posto. L'add-on ora vede la cartella condivisa (`share`).
- **La verifica guarda lo spazio giusto**: chiedeva 2 GB liberi sul pannello,
  dove non servono; ora chiede 200 MB sul pannello e mostra lo spazio per la
  copia su Home Assistant.

## 1.19.37

- **Pannelli a muro, l'installazione arriva in fondo**: GdAHome OS e l'app
  GdAHome Muro adesso sono dentro l'add-on (prima mancavano: «Manca GdAHome OS
  in questo add-on»). E l'installazione **toglie davvero il software Sonoff**
  ed eWeLink e le app inutili a muro, mettendoli da parte: «Rimetti Sonoff»
  riporta il pannello com'era, comprese le app che stavano in /data.
- **All'accensione si apre GdAHome**: GdAHome OS apriva l'app sbagliata e un
  pannello appena installato diceva «GdAHome non è installata».
- **Gli aggiornamenti arrivano da soli sui pannelli**: quando l'add-on si
  aggiorna porta con sé GdAHome OS e l'app più nuovi; poco dopo, e poi ogni
  sei ore, controlla i pannelli e aggiorna quelli indietro, installando sopra
  (restano abbinamento e impostazioni). Un pannello spento si aggiorna al giro
  dopo; nella console c'è anche il tasto «Aggiorna».
- **La plancia a muro si sceglie per nome**: diceva «undefined (non a muro)».
- **Ricerca e verifica dicono cosa stanno facendo**, invece di un tasto spento.

## 1.19.36

- **Pannelli a muro, adb parte davvero**: il programma `adb` dentro l'add-on
  non partiva — teneva la sua chiave in una cartella che nessuno creava — e
  ogni collegamento falliva in un istante, su qualunque indirizzo. Da lì il
  «nessun dispositivo» della ricerca e il «non risponde» anche su un pannello
  con la porta 5555 aperta. Ora la cartella si crea, e se adb non parte lo si
  dice con il motivo, invece di dare la colpa alla rete.
- **Il pannello che aspetta il «Consenti» si riconosce**: al primo
  collegamento il pannello chiede «Consentire il debug USB?». Prima l'add-on lo
  scambiava per un pannello che non risponde; ora la ricerca lo mostra e dice
  di toccare «Consenti» sul suo schermo, e la verifica fa lo stesso.

## 1.19.35

- **Pannelli a muro, ora l'add-on arriva ai pannelli**: dove Home Assistant
  gira in una VM o un container (per esempio su Proxmox), l'add-on stava dietro
  la rete interna di Docker e non raggiungeva la rete di casa: la ricerca non
  trovava niente e l'indirizzo a mano diceva «non risponde», anche con l'ADB
  acceso sul pannello. Ora l'add-on condivide la rete di Home Assistant
  (`host_network`) e vede i pannelli come li vede ogni altra macchina di casa.
  È l'unico permesso ampio, ed è solo la rete: disco, device e kernel restano
  blindati come prima.
- **Quando non trova il pannello, dice perché**: se la porta 5555 rifiuta
  (ADB di rete spento) compare la guida eWeLink — accendi l'ADB, e soprattutto
  **riavvia il pannello** — con un tasto «Riprova» che riprova da solo. E la
  ricerca dice quanti dispositivi ha contattato e su che rete, così si capisce
  se è il pannello o la rete.

## 1.19.34

- **Pannelli a muro**: la ricerca in rete ora trova davvero i pannelli (prima
  cercava su un elenco vuoto e non trovava niente). E quando si mette
  l'indirizzo a mano, l'add-on distingue i casi: se il pannello **rifiuta la
  porta 5555** dice che l'ADB di rete è spento — su certi firmware la sola
  modalità sviluppatore non basta, e l'ADB di rete va acceso dalle opzioni
  sviluppatore («Debug senza fili») o una volta con un cavo USB.

## 1.19.33

- **Plancia a muro sul NSPanel da 4 pollici**: il nome della stanza resta
  intero («SOGGIORNO», non più «SOGGIOR…») e l'ora si legge tutta. Il nome
  veniva misurato prima che arrivasse il suo carattere, e con un pixel in
  meno; adesso la testa si rimisura appena arrivano i caratteri, e se serve
  le linguette si stringono ancora un po'.
- **Plancia a muro sul NSPanel 120 e sugli schermi verticali stretti**: i
  riquadri crescono fino a riempire la pagina, senza il buco vuoto in fondo.
  Sul telefono crescono al massimo di due quinti, così non tornano enormi.

## 1.19.32

- **Allarme, il codice**: nel tastierino della plancia i pallini seguono le
  cifre del codice, fino a otto. Prima erano sempre quattro, e un codice da
  sei cifre sembrava non entrare (le cifre in più si scrivevano ma non si
  vedevano).

## 1.19.31

- **Casa 3D su ogni tablet**: dove il 3D non c'è (niente WebGL 2) o non
  regge, la casa si apre in pianta: ogni piano visto dall'alto, con stanze e
  dispositivi da toccare. Si passa dal 3D alla pianta e ritorno con un tasto,
  e il tablet si ricorda la scelta.
- **Casa 3D sui tablet con la grafica debole** (come il Teclast P25T): si
  apre in 3D più leggero, senza ombre e con materiali più semplici.
- **Energia, sei cerchi sul telefono**: tre sopra e tre sotto, sfalsati e al
  centro, e ogni linea si vede fino al suo cerchio.
- **Luci di Natale**: le lampadine si accendono a giochi, la stella brilla e
  la sera passa una stella cadente.
- **Server, «Altri nodi»**: il sensore dell'alimentazione del Raspberry Pi
  dice «OK» come in Home Assistant, non più «spento».
- **Configurazione, la stanza**: un sensore che appartiene già a un'altra
  scheda (per esempio la batteria del frigo) mostra la sua stanza e dove si
  cambia, invece di perdere la tendina.
- **Robot sul computer**: la sezione si prende tutta la pagina, con la mappa
  grande accanto ai comandi.

## 1.19.30

- **Energia, «Non monitorati»**: il cerchio non sparisce più quando un carico
  ha il sensore che non risponde (il trattino «—»). Si aspetta due minuti, poi
  torna col suo valore.
- **Energia, sei cerchi sul telefono**: stanno tre sopra e tre sotto, in
  colonna sotto la Casa, invece che con la seconda fila spostata a sinistra.

## 1.19.29

- **Casa 3D, si riapre sempre**: passare a un'altra app o spegnere lo schermo
  non viene più scambiato per un guasto della grafica. Con la 1.19.28, dopo
  qualche andata e ritorno la casa smetteva di aprirsi o tornava sgranata.
- **Casa 3D, la telecamera**: la finestra della telecamera si chiude sempre,
  con la ✕ o toccando fuori, anche quando il video non arriva. In quel caso
  dice cosa fare e ha «Riprova» e «Chiudi». Vale anche per il Colpo d'occhio.
- **Casa 3D più leggera**: i dispositivi con poca memoria partono dalla
  grafica leggera, e se la casa va a scatti la qualità scende da sola.
- **Home su iPhone**: la prima fila della testata (menu, nome della casa, data
  e ora) non sparisce più tornando da un'altra pagina.

## 1.19.28

- **Casa 3D sui tablet**: non si chiude più da sola dopo un attimo lasciando la
  plancia vuota. Il controllo del Premium partiva troppo presto dentro l'app e
  si perdeva; ora aspetta il collegamento, e se il ponte non risponde vale
  quello che il tablet sapeva già.
- **Casa 3D più leggera**: sui tablet usa meno memoria grafica (circa la metà,
  molto meno con poca memoria). Se il disegno si interrompe si riprende da
  sola, e se il dispositivo proprio non regge compare un messaggio con
  «Riprova» invece dello schermo nero.
- **Home, lo scorrimento**: sui tablet dentro l'app la pagina non torna più in
  cima da sola mentre si scorre.

## 1.19.27

- **Allagamenti, la valvola dell'acqua**: negli Avvisi si sceglie la valvola
  generale (o il relè che la comanda). La tessera dice se l'acqua è aperta o
  chiusa, e nella sua finestra c'è il tasto per aprirla e chiuderla; con una
  perdita in corso «Chiudi l'acqua» è il primo tasto, rosso. Chiudere chiede
  sempre conferma.
- **Sicurezza, i testi dell'impianto**: ogni testo dice se è lo stato
  dell'impianto (con lo scudo azzurro) o le anomalie (in ambra); lo stato
  scorre anche nella tessera Sicurezza della Home, e i testi possono essere
  fino a quattro. «1 ore fa» ora si legge «1 ora fa».
- **Salute dopo aver ricollegato il telefono**: il telefono che ne sostituisce
  un altro della stessa persona riprende i suoi sensori, con lo storico, e il
  nome resta quello di prima. Chi li aveva persi li ritrova da solo dopo
  l'aggiornamento.
- **Salute, misure nuove**: variabilità del battito (HRV), frequenza del
  respiro e temperatura della pelle arrivano in Home Assistant come sensori.

## 1.19.26

- **Home, il riquadro delle luci**: diventa una scena disegnata in cui ogni
  luce è la cosa vera (l'albero, il presepe, la casa con le luci esterne, la
  finestra, la stella, le ghirlande). Ci sono solo le luci configurate, il
  cielo segue l'ora del giorno, e toccando una cosa si accendono le sue luci.
- **La scheda delle luci**: in cima l'anteprima dal vivo, e per ogni luce il
  tipo da scegliere fra albero, presepe, balcone, finestra, stella e
  ghirlanda.
- **Home, «Flusso energia»**: le frecce corrono con la stessa scia di luce
  della pagina Energia, anche dove il sistema chiede meno animazioni.

## 1.19.25

- **Home, il riquadro delle luci**: dopo un tocco, o quando la luce si accende
  o si spegne da sola, la tessera cambia stato subito invece di aspettare
  fino a un minuto.

## 1.19.24

- **Collega l'app**: sotto il QR c'è sempre il codice con «Copia il codice»,
  e «Apri GdAHome su questo telefono» per chi apre la pagina dal telefono da
  collegare. Riabbinando un telefono, il tasto per un'app nuova non si scambia
  più per quello da premere.
- **Plancia a muro, il riposo**: oltre all'orologio, «Cielo di casa» (il cielo
  che segue l'ora e il meteo, con la luna di notte) o «Cornice foto», con le
  foto caricate dalla configurazione che restano in casa.
- **Casa 3D**: le scritte dei dispositivi non si coprono più, e il tasto
  «Nomi» sceglie fra tutti, solo gli accesi o nessuno.
- **Home, «Flusso energia»**: un blocco grande con sole, rete, batteria e
  casa, da accendere in Configurazione › Home.
- **Configurazione sul telefono**: la colonna delle schede scorre fino
  all'ultima.

## 1.19.23

- **Sicurezza, i testi dei sensori**: un sensore che restituisce un testo (lo
  stato dell'impianto, le anomalie) si sceglie nella configurazione della
  Sicurezza: la pagina Sicurezza lo mostra per intero sotto l'antifurto, e in
  Home compare una riga piccola che scorre quando segnala qualcosa.

## 1.19.22

- **I tuoi telefoni**: nel menu ••• di ogni telefono, «Nuovo QR per questo
  telefono», per quando l'app è stata cancellata e rimessa: il telefono
  rientra col suo nome, la sua persona e i suoi dati, senza occupare un posto
  in più.
- **Energia sul tablet**: la prima linguetta, «Report», non resta più tagliata
  a sinistra.

## 1.19.21

- **Energia**: sparisce «Maximum call stack size exceeded». Con la sola
  potenza d'immissione della rete (o la sola scarica della batteria) la
  plancia finiva per leggere all'infinito un suo stesso numero, e con lui si
  fermavano anche altre letture della casa. Le configurazioni già salvate così
  tornano a funzionare da sole.
- **Energia, storico**: con uno storico grande l'anno non resta più fermo su
  «Sto ancora leggendo le statistiche del Recorder»: se il Recorder non ce la
  fa in un colpo solo, l'anno si legge un mese alla volta, e i mesi già chiusi
  si tengono sul dispositivo, così alla volta dopo arrivano subito.
- **Barra in basso**: con la plancia accesa a lungo, nascondere e mostrare le
  voci continua a funzionare.
- **Salute dal telefono**: riabbinando il telefono (o con un telefono nuovo
  della stessa persona) i sensori della Salute restano gli stessi, e il loro
  storico continua invece di restare orfano nel Recorder.

## 1.19.20

- **Campanello**: la notifica di chi ha suonato ha sempre la foto, anche se
  la stessa telecamera aveva appena mandato quella di un movimento.
- **Energia**: con la casa collegata (il pallino verde) non compare più
  «la casa non risponde»; se il collegamento cade, i numeri tornano da soli
  in pochi secondi.
- **Luci e dispositivi**: se dopo il collegamento gli stati della casa non
  arrivano, la plancia li richiede da sola, e una luce accesa non resta più
  mostrata spenta.

## 1.19.19

_App GdAHome._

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

## 1.19.18

_App GdAHome._

- **Il menu c'è sempre**: quando la casa non si apre, la pagina che dice
  perché ha il ☰ del menu, e si può andare nelle altre sezioni. Da lì si
  apre anche GdANav, che sul telefono funziona senza la casa.

## 1.19.17

_App GdAHome._

- **Navigatore, percorso sulla strada**: nella mappa normale e nella vista
  immersiva la linea del percorso sta sulla strada disegnata, non più
  qualche metro di lato sui marciapiedi o sulla corsia d'emergenza.
- **Vista immersiva più pulita**: niente più blocco grigio delle corsie
  sopra la strada; il percorso è una linea sola dall'inizio alla fine, e la
  freccia della manovra è larga quanto lei. Alle uscite la freccia segue la
  rampa fin dove gira. Le corsie da tenere restano nella scheda della
  manovra.
- **Senza navigazione la freccia segue l'auto**: finita una navigazione, le
  viste 3D, aumentato e Corsie restavano ferme dov'era finito il viaggio.

## 1.19.16

_App GdAHome e add-on._

- **Casa 3D, più spazio alla casa**: le fasce ai lati (dispositivi e
  comandi) si richiudono con un tocco e restano chiuse finché non le
  riapri, così la casa prende tutto lo schermo.
- **Casa 3D, modalità del clima**: toccando un climatizzatore o un
  termostato nella casa, o il suo tasto nell'elenco, si sceglie la
  modalità (caldo, freddo, automatico, spento…) da un menu.
- **Vista «Corsie» del navigatore**:
  - la fascia verde gira dove si incontrano le corsie, sull'asfalto, senza
    tagliare sul marciapiede o andare oltre l'incrocio;
  - sulla fascia ci sono le frecce delle manovre, anche agli svincoli;
  - non va più al contrario né a scatti quando l'auto è ferma o lenta;
  - dove mancano i dati delle corsie, le corsie si stimano dalla mappa.
- **Navigatore, incroci a senso unico**: dove il percorso viene corretto
  sulle strade vere, la linea resta sul ramo giusto dell'incrocio.
- **Marciapiedi e palazzi**: i marciapiedi hanno il cordolo, le lastre e
  gli angoli arrotondati, e si abbassano alle strisce; i palazzi si vedono
  tutti, anche lontano, con altezze più vicine al vero.
- **Android Auto, musica**: quando i tasti della mappa spariscono, il
  riquadro della musica sale al suo posto, senza scatti.

## 1.19.15

_App GdAHome e add-on._

- **Il navigatore ha la vista «Corsie»**: accanto al «3D aumentato», nel
  tasto della vista (e su Android Auto nelle impostazioni della mappa),
  una vista a corsie come nei navigatori più moderni. Le strade sono
  larghe quanto le loro corsie, con la segnaletica vera: linee, frecce
  sull'asfalto, strisce pedonali, linee d'arresto, semafori e uscite
  dell'autostrada. Il percorso è una fascia verde sulla corsia da tenere,
  che diventa arancio o rossa dove c'è coda. Traffico, autovelox,
  segnalazioni, musica e avvisi ci sono come nelle altre viste.

## 1.19.14

_App GdAHome e add-on._

- **Collegamento più sicuro**: per capire se il telefono è sulla rete di
  casa l'app si fida solo dell'add-on aggiornato, e quando la casa non si
  raggiunge spiega cosa fare invece di dire soltanto «Non trovo la casa».
- **Se l'add-on è da aggiornare, l'app lo dice**: con un add-on di qualche
  versione fa, fuori casa l'app chiede di aggiornarlo in Home Assistant.

## 1.19.13

_App GdAHome e add-on._

- **Mai contromano, anche con l'app accesa da giorni**: dove due sensi
  unici fanno un triangolo, il navigatore rifà il percorso sul ramo
  giusto anche quando l'app resta accesa a lungo (le strade della mappa
  si ricaricano da sole), e controlla i primi chilometri appena parte la
  guida. In «Android Auto» (o «CarPlay») nel menu, la parte «I sensi
  unici» dice cosa ha controllato e cosa ha corretto.
- **Casa 3D, dispositivi che non si accavallano**: più luci nella stessa
  stanza non finiscono più tutte al centro, una sopra l'altra: si
  dispongono distanziate, e una casa già fatta si sistema da sola
  aprendola. I tasti sullo schermo non si coprono.
- **Casa 3D, spostare i dispositivi sul muro**: in «Arreda» termostato,
  tapparella e gli altri dispositivi si trascinano anche prendendo il
  loro tasto, e i comandi per girarli o toglierli stanno sopra il tasto.

## 1.19.12

_App GdAHome e add-on._

- **La radio di casa si comanda dal navigatore**: le radio e le playlist
  di casa restano in auto, ma la radio si comanda dal lettore sulla
  mappa, dal telefono e dal Menu «Musica di casa», non dai tasti del
  volante. Sul solo telefono suona con l'app aperta.
- **L'attesa d'avvio anche con «riduci animazioni»**: se il telefono o il
  PC chiedono meno animazioni, l'attesa resta calma ma viva (luce che
  respira, finestre che si accendono) invece di restare ferma. Aprendo
  la plancia in Home Assistant, al posto del bianco c'è già il fondo
  dell'attesa.
- **Niente più «fa caldo» per la TV o il PC**: l'avviso del caldo e del
  freddo guarda i termometri delle stanze, non le temperature interne
  di televisori, computer ed elettrodomestici, e porta il nome della
  stanza.
- **La finestra della telecamera resta la telecamera**: quando cambiava
  una luce, dentro la telecamera aperta poteva comparire l'elenco delle
  luci. Ora ogni finestra mostra solo il suo contenuto.

## 1.19.11

_App GdAHome e add-on._

- **Le radio e le playlist di casa in auto**: le radio preferite della
  casa e le playlist della pagina Musica si ascoltano in macchina, dal
  telefono («Dalla casa») e da Android Auto (Menu › «Musica di casa»).
  Le radio suonano direttamente nel telefono, coi tasti del volante; le
  playlist di Spotify partono nell'app Spotify. Quelle che si possono
  suonare solo in casa lo dicono e si possono avviare in casa.
- **La musica parte anche se l'app è chiusa**: con niente che suona, nel
  navigatore c'è «▶ Spotify» (o l'app scelta in «App della musica»), e
  un tocco la fa partire.
- **Un'attesa nuova, col logo che si accende**: all'apertura dell'app e
  della plancia in Home Assistant le iniziali del logo si srotolano, si
  incastrano nel logo e la casa si accende; poi un cerchio d'oro svela
  la plancia. Senza allungare l'avvio, e ferma con «riduci animazioni».

## 1.19.10

_App GdAHome e add-on._

- **Musica in auto che si comanda**: su Android Auto il brano in
  riproduzione è un piccolo lettore sulla mappa, con copertina, titolo,
  artista e i tasti precedente, pausa e successivo da toccare. Si riduce
  a una pillola e ha una forma compatta quando la mappa è affiancata
  alla musica; la barra in alto torna quella di sempre.
- **Costo del viaggio giusto**: l'energia caricata a casa vale per i
  viaggi finché è in batteria, col suo prezzo vero e la parte dal sole;
  se non si sa, si usa la tariffa di casa e, solo in ultimo, il prezzo
  delle opzioni, detto come stima. Sui viaggi corti il consumo è scritto
  «circa».
- **Ricariche di casa più complete**: una ricarica a cavallo della
  mezzanotte, o con la wallbox che si ferma e riparte col sole, conta
  tutta; una ricarica fatta fuori casa non è più «di casa».

## 1.19.9

_App GdAHome e add-on._

- **Musica e avvisi di casa in auto, sistemati**: la musica e gli avvisi
  compaiono anche senza una destinazione. Se dai il permesso per la
  musica con l'app già aperta, la musica parte subito, senza riavviare;
  se manca, l'auto te lo dice da fermo e il telefono apre la pagina
  giusta. Un avviso arrivato mentre guardi il Menu torna sulla mappa, e
  un allarme non blocca più gli avvisi successivi. Il tasto della casa
  resta sempre in alto.
- **CarPlay**: i tasti della musica compaiono solo quando suona Apple
  Music; con CarPlay acceso e il telefono bloccato la notifica arriva
  comunque anche sul telefono.
- **Navigatore 3D più leggero in auto**: la scena 3D disegna meno
  fotogrammi e meno pixel, secondo la velocità e il calore del telefono,
  e si ferma quando non serve: telefono e navigatore restano fluidi.
- **Casa 3D dalla pianta in PDF**: i PDF dei progetti si leggono dal
  disegno: muri, porte, stanze coi loro nomi e balconi, senza quote,
  cartiglio e unità vicine. I metri non sono più da scrivere: la scala
  si ricava dal foglio e si può correggere.
- **Energia, una disposizione per zona**: con più impianti ogni zona
  tiene i suoi cerchi; sistemarne una non scombina più l'altra, e i
  cerchi non escono più dal riquadro.

## 1.19.8

_App GdAHome e add-on._

- **Energia: i consumi non monitorati**: nel flusso dell'energia un nuovo
  cerchio «Non monitorati» mostra in tempo reale quanto consuma la casa
  oltre ai carichi configurati (per esempio 120 W di casa, 81 W misurati:
  39 W non monitorati). Mai negativo, niente rumore sotto i 5 W, e vale
  anche per i totali del giorno e del mese.
- **Interruttore fatto a mano**: fra le entità personalizzate c'è il tipo
  interruttore, con il servizio di Home Assistant da chiamare e lo stato
  da leggere.
- **Casa 3D dal modello**: si può caricare un modello 3D della casa e
  vederla così com'è.
- **Assistente di casa più intelligente**: frasi giuste, consigli in
  ordine di importanza (prima sicurezza e danni, poi soldi e comfort),
  guarda il contesto (casa vuota, notte, meteo fuori) e si ricorda cosa
  hai già fatto o scartato; serrature, antifurto e garage chiedono
  conferma.
- **Navigatore mai contromano**: all'incrocio il percorso non fa più
  prendere un tratto di senso unico al contrario, tiene la strada giusta.
- **Avvisi di casa nel navigatore**: mentre guidi le notifiche di casa
  (elettrodomestici, antifurto, campanello, allarmi) compaiono sopra la
  mappa, sul telefono, su Android Auto e su CarPlay. Gli urgenti restano
  finché non li chiudi, gli altri spariscono da soli; i comandi delicati
  chiedono conferma.
- **Musica nel navigatore**: titolo, copertina e comandi della canzone
  in riproduzione direttamente nel navigatore (Android: qualsiasi
  lettore, Spotify compreso; iPhone: Apple Music). Si spegne da «Casa e
  musica in guida».

## 1.19.7

_App GdAHome e add-on._

- **Gli aggiornamenti del Marketplace anche dall'app**: la prima volta
  l'app mostra l'avviso del Marketplace di Home Assistant e chiede a un
  amministratore di accettarlo anche per GdAHome; da lì «Installa»
  funziona direttamente dall'app. Niente si accetta da solo.

## 1.19.6.1

_Solo Home Assistant: l'app sul telefono non cambia._

- **Gli aggiornamenti del Marketplace si installano dalla plancia**: da
  Home Assistant 2026.11 l'avviso del Marketplace va accettato da ogni
  utente, e la plancia aperta in Home Assistant ora installa con l'utente
  di chi la guarda. Se l'avviso non è ancora accettato, la plancia lo dice
  in italiano e porta al Marketplace.

## 1.19.6

_App GdAHome e add-on._

- **Meno carico sulla casa**: la plancia non si ricollega più a raffica
  quando Home Assistant è lento, e l'app chiude i collegamenti agli stati
  che non usa più. Su un tablet a muro sempre acceso si accumulavano, e
  facevano salire il processore e rallentare le risposte.
- L'add-on fa meno lavoro a ogni cambio di stato.
- **La plancia in Home Assistant su una casa lenta**: i comandi dati
  mentre la plancia si sta collegando non si perdono più, le entità non
  risultano «non trovate», e la pagina d'apertura non resta grigia: dice
  che sta aspettando e riprova da sola.
- **La Casa 3D dalla pianta arredata**: una planimetria a colori con i
  mobili disegnati (anche presa da una schermata, con icone sopra) dà le
  stanze separate dalle porte, le finestre, le misure controllate sulle
  porte e gli arredi principali (letti, divano, tavolo, cucina, sanitari,
  armadi, scrivania), che si possono spostare o togliere.

## 1.19.5

_App GdAHome e add-on._

- **Le auto elettriche nuove**: nella sezione Auto ci sono 11 marche in più
  (fra cui Alpine, Denza, Geely, Maserati, Mitsubishi, Omoda, Jaecoo,
  Zeekr) e le novità fino a novembre 2026, come Leapmotor B03X e B05, Kia
  EV2, Hyundai IONIQ 3, Volkswagen ID. Polo, ID. Cross e ID.3 Neo, MG4
  Urban, BYD Atto 3 Evo, Volvo ES90. Il navigatore ne conosce batteria e
  ricarica per stimare consumi e autonomia.
- **Niente più «login fallito»** all'apertura della plancia in Home
  Assistant: telecamere e calendari non usano più un accesso vecchio
  rimasto nel browser.

## 1.19.4.1

_Solo Home Assistant: l'app sul telefono non cambia._

- **I comandi dalla plancia dentro Home Assistant tornano a funzionare**:
  dalla 1.19.3, dopo essere tornati sul pannello, luci e dispositivi si
  vedevano ma non rispondevano ai comandi.

## 1.19.4

_App GdAHome e add-on._

**Nell'app, il navigatore:**

- **Le rotonde nel verso giusto**: l'icona della manovra gira in senso
  antiorario e mostra l'uscita (destra, dritto, sinistra, indietro), anche
  su Android Auto. Nel 3D il percorso non fa più la «V» all'ingresso della
  rotonda e la freccia punta verso l'uscita.
- **Le rotonde a raso restano a terra**: vicino a un ponte non vengono più
  disegnate sopraelevate.
- **L'auto sulla strada**: quando il GPS la dà accanto alla strada, la
  freccia si mette sulla strada.
- **In galleria la guida continua**: senza GPS la freccia va avanti lungo
  il percorso alla velocità di prima, e si riallinea all'uscita.

**Nell'app:**

- **Il menu laterale** si apre una volta sola, scivolando come quando si
  chiude, senza ridisegnarsi.
- Controlli di sicurezza più stretti sulle pagine che si aprono dentro
  l'app e sul collegamento con la casa.

**Nell'add-on:**

- Chiede a Home Assistant meno permessi: solo quelli che usa davvero.

## 1.19.3.1

_Solo Home Assistant: l'app sul telefono non cambia._

**Nella plancia, la guida dentro il Config:**

- **«📖 Come si configura questa scheda»**: nell'editor, sotto la ricerca,
  apre la guida della scheda che stai guardando (in basso sul telefono, a
  destra sul computer). A cosa serve, i passi uno alla volta con «Comincia»
  e «Avanti», cosa trovi e i consigli. **«👉 Mostrami»** porta la scheda sul
  campo di cui parla il passo e lo accende col numero del passo. Cambiando
  scheda, la guida segue.
- **«🧭 Da dove comincio»**: l'ordine consigliato per una casa nuova, con
  «Vai ›» che apre la scheda con la sua guida e la spunta «Fatto» per
  ricordarsi a che punto si è.
- **La Casa 3D**: in «Crea la tua casa», accanto alla ✕, **«📖 Come si fa»**
  apre la guida del passo in cui sei, e cambia con lui. Sul computer è una
  colonna a sinistra e la planimetria resta libera.
- Sul telefono, con la guida aperta, i tasti in fondo («Avanti», «Salva»)
  si possono far salire sopra di lei.

**Il manuale d'uso** (`docs/MANUALE.md`, anche in PDF): tutte le schede
dell'editor una per una (capitolo 27) e la Casa 3D passo per passo
(capitolo 28), con le schermate numerate. La guida dentro il Config dice le
stesse parole del manuale: si prendono da lì.

## 1.19.3

_Add-on e app GdAHome._

- **Il logo di GdAHome ovunque**: le icone dell'integrazione in Home
  Assistant e in HACS, la schermata d'avvio della plancia, il segno in cima
  a Configurazione, la scritta accanto al logo e i messaggi d'errore della
  pagina.
- **Riaprendo l'app la plancia si ricollega da sola**: il puntino in alto
  non resta più rosso, e non serve ricaricare la pagina.
- **Nell'app, il navigatore senza destinazione** segue chi cammina: la
  freccia e la mappa vanno con te anche a passo lento, in 3D e in 2D.
- **L'Assistente di casa** dice bene il plurale: «Bagno e altre 4 sono
  aperte. Meglio chiuderle prima.»

## 1.19.2

_Add-on._

**Nella plancia:**

- **La Casa 3D dalla pianta in 3D**: una pianta già disegnata in 3D (vista
  dall'alto un po' di sbieco, con i pavimenti colorati) adesso dà muri,
  stanze, porte e finestre giusti. Prima il parquet in ombra diventava muro
  e i lati dei muri diventavano stanze. Il fondo e la cornice di uno
  screenshot si tolgono da soli. Le misure vanno sempre confermate al passo
  «Scala».
- **Le azioni rapide sulle porte col PIN** chiedono lo stesso PIN della
  sezione Porte e cancelli; il PIN non si copia nell'azione.
- **Le telecamere riservate**, i **Rilevamenti** e l'interruttore che spegne
  le telecamere tornano in Config › Sicurezza: per un errore non si vedevano.
- **I widget**: ogni tessera con una sezione può aprirla direttamente al
  tocco, e la tessera dell'UPS può comparire solo quando va a batteria o c'è
  un avviso.

## 1.19.1

_App GdAHome._

**Nell'app, gli orologi (Apple Watch e Wear OS):**

- **Lo stato giusto al polso**: dopo un comando il tasto si gira subito, e
  poi l'orologio controlla lo stato vero della casa finché non è quello
  giusto. Prima la luce si accendeva ma sull'orologio restava «spenta»,
  soprattutto con le luci collegate a un'altra entità nella plancia.
- Con l'app aperta al polso lo stato si aggiorna da solo anche quando un
  dispositivo cambia da un'altra parte.

## 1.19.0

_App GdAHome e add-on._

**Nell'app, il navigatore:**

- **Zoom agli incroci**: arrivando a una svolta la mappa si avvicina, e in
  marcia in città si allarga un poco, senza andare troppo lontano.
- **La riga del viaggio in auto** non si taglia più nello schermo diviso, e
  i km dell'auto sono quelli che resteranno all'arrivo.
- **Meno calore e meno scatti**: il 3D si ferma quando il navigatore è
  nascosto dietro un'altra sezione di GdAHome, e lo schermo non resta acceso
  per lui; il passaggio fra giorno e notte non ricarica più tutta la scena;
  il percorso non si ridisegna tutto ogni pochi secondi; il telefono che non
  regge i 60 fotogrammi resta a 30; la memoria non cresce più nei viaggi
  lunghi.
- **I nomi sui ponti di notte** hanno i colori della notte.
- **Gli avvisi del navigatore** («3D aumentato non è disponibile…») restano
  nel navigatore, e non compaiono più sulle altre sezioni.
- Dopo un ricalcolo la freccia è quella giusta, e «Prendila» non fa perdere
  la linea del percorso; il traffico si conta una volta sola.
- Le segnalazioni mandano una posizione arrotondata.

**Nell'app:**

- **Il pannello a muro** svegliato dal campanello non resta più sopra la
  schermata di blocco: ci sta per lo squillo, e poi se ne va.
- **Le ricette dell'orologio e dell'auto** non accettano più serrature e
  antifurto.
- **I tasti delle notifiche**, con il lucchetto dell'app attivo, partono solo
  dopo il riconoscimento.

**Nell'add-on:**

- **Le telecamere riservate** restano chiuse anche fra i media di Home
  Assistant e nelle risposte che li riportano.
- Il link «Note» di un aggiornamento nella plancia apre solo pagine web.
- Un tetto alle foto caricate e al codice del pannello a muro provato di
  seguito.

## 1.18.26

_App GdAHome._

**Nell'app, il navigatore:**

- **Gli eventi sulla strada**: sulla mappa compaiono incidenti, strade
  chiuse, lavori e pericoli (veicoli fermi, ghiaccio, nebbia, corsie
  chiuse…), ognuno col suo simbolo. Le strade chiuse e i tratti coi lavori
  si vedono anche sulla strada, tratteggiati: rossi e bianchi le chiusure,
  arancio e bianchi i lavori. Anche in 3D e in auto.

**Nell'app:**

- **Zigbee nel menu non sparisce più**: se all'apertura la casa rispondeva
  ancora senza Zigbee, la voce restava nascosta finché non si chiudeva e
  riapriva l'app. Adesso l'app richiede da sola, e la voce torna.

Per tutte e due va aggiornata l'app.

## 1.18.25

_App GdAHome e Home Assistant._

**La Salute:**

- **Lo storico a un tocco**: toccando una scheda — passi, battito,
  pressione, peso, sonno, ossigeno, calorie — si apre la sua storia: gli
  ultimi 7, 30 o 90 giorni, con media, minimo e massimo (e il totale dei
  passi e delle calorie), il grafico e i giorni uno per uno. Toccando un
  giorno, anche nelle colonne dei passi, si vede quel giorno: tutte le misure,
  e passi e battito ora per ora.

**Da fuori casa:**

- **La casa accesa due volte si riconosce davvero**: se la stessa casa gira
  su due macchine (un backup di Home Assistant ripristinato altrove, una
  vecchia installazione rimasta accesa), da fuori l'app si collegava e si
  scollegava di continuo. Il riconoscimento della 1.18.20 non scattava mai:
  adesso GdAHome se ne accorge, lascia il posto all'altra copia e lo dice
  nella console dell'add-on, con cosa fare. E nel registro ogni caduta dice
  il suo motivo, non più solo «filo chiuso».

**Nell'app, il navigatore:**

- **Il traffico dei due sensi, ognuno nella sua metà di strada**: senza un
  percorso, sulle strade a doppio senso le linee del traffico si
  sovrapponevano e facevano una treccia rossa e gialla. Adesso le code di un
  senso e dell'altro stanno affiancate, ognuna dal suo lato, anche in curva.

Per lo storico della Salute e per la casa doppia va aggiornato l'add-on in
Home Assistant; per il navigatore, l'app.

## 1.18.24

_App GdAHome._

**Nell'app, il navigatore:**

- **Le strade nuove ci sono**: svincoli e rotonde che la mappa segna ancora
  «in costruzione» non venivano disegnati, e la linea del percorso e quella
  del traffico correvano nel vuoto, lontano da ogni strada. Adesso si
  disegnano come le altre, con i loro ponti.
- **Ai caselli una pensilina**: i caselli dell'autostrada e della
  tangenziale comparivano come palazzi con le finestre, di traverso sulle
  corsie, e il percorso ci passava dentro. Adesso sono tettoie su pilastri.
- **In auto, a schermo diviso, la navigazione resta in mezzo**: con la mappa
  in mezzo schermo l'auto poteva finire tutta da una parte.
- **In auto i tasti dello zoom rispondono subito**. E in autostrada, passato
  uno svincolo, la mappa non si allontana più di colpo: lo fa piano.
- **La scena 3D nella diagnosi**: nella scheda «Android Auto» si legge
  com'era la scena dell'auto nell'ultimo viaggio (lo schermo, le aree
  libere, lo zoom scelto), per capire subito cosa non torna.

**Dall'orologio:**

- **La conferma arriva subito**: si premeva, e il colpetto di conferma
  arrivava dopo qualche secondo. Adesso arriva appena la casa accetta il
  comando.
- **La riga dice com'è adesso**: la luce si accendeva, ma sull'orologio
  restava «spenta». Adesso la riga cambia al tocco, e poi vale quello che
  dice la casa; se il comando non parte torna com'era, con l'avviso.

Per l'orologio serve l'app aggiornata anche al polso: su Apple Watch e su
Wear OS si aggiorna insieme a quella del telefono, a volte qualche ora dopo.

## 1.18.23

_App GdAHome._

**Nell'app, il navigatore:**

- **I sottopassi non hanno più le scatole**: dove una stradina passa sotto
  l'autostrada comparivano due blocchi di cemento ai lati della carreggiata,
  come un cavalcavia a cui manca il ponte. Adesso la strada passa sotto e
  basta.
- **L'ombra sotto i ponti è pulita**: sotto i viadotti il suolo faceva
  chiazze a righe, che cambiavano muovendo la mappa.
- **Guardando avanti la mappa resta in 3D**: spostando la mappa lontano
  dall'auto finivano le strade in 3D, e del percorso restava una linea
  sottile. Adesso la scena e la linea grande arrivano dove si guarda.
- **Alle svolte la linea gira sull'incrocio**: in certi incroci girava
  qualche metro prima o dopo. E nei tratti interrati non fa più scalini.
- **La linea resta intera sopra la strada**: guardando da lontano, o dopo
  tanti chilometri di viaggio, su rampe e ponti poteva comparire a pezzi.

**Dall'orologio:**

- **«Fatto», e la luce si accende davvero**: un'azione «gruppo di luci» con
  dentro un interruttore (una luce che sta su un relè) rispondeva «Fatto» e
  non faceva niente. Vale anche per i tasti in macchina.
- **Aggiornata l'app, l'orologio comanda subito**: dopo l'ultimo
  aggiornamento, finché non si riapriva la plancia ogni luce rispondeva
  «Questo si fa dal telefono: apri GdAHome».
- **Col telefono in tasca il comando arriva**: se il collegamento dell'app
  con la casa si era addormentato, il comando andava perso. Adesso l'app se
  ne accorge e si ricollega prima di mandarlo.
- **La riga sull'orologio dice com'è adesso**: dopo il comando la luce
  risultava ancora com'era prima. E «Apri o chiudi» su una serratura chiusa
  la richiudeva invece di aprirla.

Se dopo l'aggiornamento l'orologio dice ancora «Parte quando apri GdAHome
sul telefono», basta aprire GdAHome una volta e lasciare la plancia in vista
qualche secondo.

## 1.18.22

_App GdAHome e Home Assistant._

**Nell'app, il navigatore:**

- **La linea del percorso non va più a zig zag**: su certe strade larghe e
  nei parcheggi la linea ondeggiava invece di stare dritta sulla strada.
- **La linea grande non sparisce più guardando avanti**: spostando la mappa
  lungo la strada da fare, la linea grande finiva e ne restava una sottile,
  fuori posto. Adesso arriva fin dove la mappa è in 3D.

**Dall'orologio:**

- **Su Wear OS «Fatto» vuol dire fatto**: l'orologio diceva «Fatto» anche
  quando il comando non partiva. Adesso dice com'è andata davvero, e se la
  casa non risponde lo scrive.
- **Dall'orologio si comanda anche col lucchetto dell'app**: con il lucchetto
  acceso, Apple Watch e Wear OS rispondevano «Parte quando apri GdAHome sul
  telefono» a ogni tasto. L'orologio è di chi lo porta: adesso comanda. In
  macchina resta com'era: col lucchetto niente parte da solo.

**La salute:**

- **Su Android tornano battito, sonno e le altre misure**: dopo gli ultimi
  aggiornamenti Android aveva tolto i permessi di Health Connect, e
  arrivavano solo passi, distanza e calorie. L'app li richiede da sola alla
  prima apertura; nella pagina «Salute» dell'app c'è il tasto «Dai i
  permessi che mancano».
- **Il nome con il ritratto**: nella pagina Salute il nome non sta più sotto
  il titolo, dove sembrava il nome della sezione, ma apre la pagina col
  ritratto che la persona ha in «Persone».

## 1.18.21

_App GdAHome._

**Nell'app, il navigatore:**

- **La linea del percorso sulla strada**: in tante zone la linea correva
  qualche metro accanto alla strada, o finiva sulla carreggiata opposta di
  una strada a due carreggiate. Adesso si appoggia sulla strada della mappa,
  dal lato in cui si va, anche agli svincoli.
- **Sui viadotti la linea resta sopra**: non scende più sulla strada che
  passa sotto il ponte.
- **La strada già fatta arriva fino all'auto**: la striscia del percorso
  passato non resta più indietro per poi ridisegnarsi a salti.
- **Su Android Auto la mappa 3D più fluida con l'app aperta**: aprendo
  GdAHome sul telefono mentre si guida, la mappa sull'auto andava a scatti.
  Adesso la mappa dell'auto lavora per conto suo (da Android 11).

## 1.18.20

_App GdAHome e Home Assistant._

**Da fuori casa:**

- **Niente più cadute continue per una casa doppia**: se la stessa casa è
  accesa su due macchine (un backup di Home Assistant ripristinato su un
  altro computer, una vecchia copia rimasta accesa), le due si rubavano il
  posto e da fuori l'app cadeva di continuo. Adesso GdAHome se ne accorge,
  lascia il posto all'altra copia e lo dice nella console dell'add-on, con
  cosa fare: spegnere la copia in più.

**Il clima:**

- **Su iPhone la barra della temperatura non apre più la finestra**: lasciando
  la barra, sull'iPhone si apriva lo stesso la finestra del clima sotto il
  dito, e il tocco dopo poteva passare il termostato in automatico.

## 1.18.19

_App GdAHome._

**La salute:**

- **Su Android torna la Salute**: Google ha approvato i permessi di Health
  Connect. Le misure dell'orologio (passi, battito, sonno, peso e le altre)
  si portano di nuovo alla casa, anche ad app chiusa.

**Nell'app, il navigatore:**

- **La linea del percorso sulla strada giusta**: agli svincoli e alle
  rotonde la linea non va più verso l'uscita per poi tornare, e la freccia
  resta sulla strada su cui si è.
- **Il traffico sulla linea del percorso**: non corre più di fianco al
  percorso; lungo la strada da fare lo dicono i colori del percorso.
- **La freccia più fluida**: niente più salti mentre arrivano i pezzi di
  mappa nuovi, e più fotogrammi andando.
- **Su Android Auto la freccia in mezzo**: anche con lo schermo diviso (la
  musica a destra) e con le schede della navigazione aperte.
- **Lo zoom**: i tasti + e − e le dita funzionano anche nella mappa 3D; in
  autostrada la mappa si allontana meno.

## 1.18.18

_App GdAHome e Home Assistant._

**Il solare termico:**

- **La pompa di calore sul boiler**: quando il boiler assorbe corrente è la
  sua pompa di calore che scalda l'acqua, e la pagina lo fa vedere: la
  ventola sulla testa del boiler gira, ne esce l'aria, le spire attorno al
  serbatoio si accendono col calore che entra, e in alto si legge «Pompa di
  calore attiva».
- **E la resistenza interna**: oltre 1 kW non è la pompa di calore ma la
  resistenza dentro il serbatoio: la ventola si ferma, la resistenza in
  fondo si accende rossa, l'acqua sopra si scalda, e si legge «Resistenza
  accesa».

**Nell'app, il navigatore:**

- **Gli edifici veri restano aggiornati**: ogni mese escono gli edifici
  nuovi di Overture Maps, e l'app riscarica da sola il pacchetto della tua
  zona, solo in Wi-Fi o su una rete che non si paga a consumo. Finché il
  nuovo non è arrivato intero, la mappa usa quello di prima.

## 1.18.17

_App GdAHome e Home Assistant._

**Le telecamere:**

- **Niente più riquadro nero**: certe telecamere si collegavano ma non
  mandavano un'immagine che il browser sapesse mostrare (un video H.265, il
  solo audio, il sonoro non concesso), e il popup restava nero. Adesso, se
  l'immagine non arriva, si prova da solo la strada dopo, fino alle
  istantanee: la telecamera si vede sempre.

**I dispositivi:**

- **Il logo dell'integrazione**: ogni dispositivo ha accanto il logo della
  sua integrazione, e lo ha anche la testa di ogni gruppo.

**L'orologio:**

- **Lo stato giusto dopo un comando**: dopo aver acceso o spento qualcosa dal
  polso, la riga dice subito com'è adesso (Accesa, Spenta…), su Apple Watch e
  su Wear OS, anche col telefono in tasca.
- **Wear OS: gli avvisi si leggono**, in un riquadro scuro al centro.

**Nell'app, il navigatore:**

- **Gli edifici veri lungo la strada**: dove OpenStreetMap non li ha, la
  scena 3D prende quelli di Overture Maps (con quelli che Microsoft ha
  ricavato dalle foto dal satellite, con l'altezza). Il pacchetto della zona
  si scarica una volta, solo in Wi-Fi o su una rete che non si paga a
  consumo, e poi va anche senza rete.
- **La freccia sta dove sta l'auto**: la posizione si segue lungo il percorso
  con la velocità che dà l'auto, più fluida e senza scatti.
- **Alle svolte**: fermi davanti a una svolta la freccia non ha già girato.
- **La striscia del traffico** su Android Auto si vede bene, copre tutto il
  viaggio e dice dove si è.
- **Sotto un ponte basso** la linea del percorso non sale più
  sull'impalcato, e gli alberi ci sono solo dove c'è un bosco o un parco.

## 1.18.16

_App GdAHome e Home Assistant._

**Il tablet a muro:**

- **Il sensore di presenza sveglia sempre lo schermo**: se il sensore era
  ancora acceso quando il tablet andava a riposo, chi tornava davanti non lo
  svegliava più finché il sensore non si spegneva e riaccendeva. Adesso,
  finché il sensore vede qualcuno, il tablet resta acceso, e si sveglia
  appena il sensore si riaccende.

**Il clima:**

- **La barra della temperatura non apre più la finestra**: lasciando la barra
  si apriva la finestra del clima sotto il dito, e il tocco dopo poteva
  passare il termostato in automatico. E il grado scelto resta quello,
  invece di tornare per un attimo al valore di prima.

**L'orologio:**

- **Apple Watch: «Fatto» solo quando la casa ha sentito**: col telefono in
  tasca il comando poteva non partire mentre il polso diceva «Fatto». Adesso
  il telefono si prende il tempo di finire, e al polso arriva com'è andata
  davvero, o perché non è partito.

**Nell'app, il navigatore:**

- **Lo schermo resta acceso mentre guidi**, anche senza lo schermo dell'auto:
  il telefono sul supporto non si scurisce e non si spegne più.
- **Evita ZTL**: fra le opzioni del percorso c'è «ZTL», accesa di serie. Le
  ZTL attive per cui non hai il permesso si girano al largo su tutti i
  percorsi; spenta, il percorso ci passa e la guida avvisa prima del varco.

## 1.18.15

_App GdAHome e Home Assistant._

**L'orologio:**

- **Tutti i dispositivi al polso**: sull'orologio Wear OS e sull'Apple Watch
  arrivano anche le luci e le prese spente, non solo quelle accese — con le
  luci spente diceva «Nessun dispositivo da comandare». In auto restano solo
  porte, cancelli e quello che è acceso, come prima.
- **Il navigatore al polso trova il telefono** anche quando l'orologio Wear
  OS non lo vede fra quelli con GdAHome; se davvero non risponde, dice
  perché: l'orologio non è collegato, o GdAHome sul telefono va aggiornata.

**Nell'app, il navigatore:**

- **La linea non sale più sui cavalcavia**: dove la strada passa sotto un
  ponte la linea resta a terra, e il tratto coperto è tenue e tratteggiato,
  senza frecce. Sotto i ponti niente più tremolio.
- **La linea sta sulla strada**: dove i dati la spostavano di qualche metro
  di lato, ora segue la carreggiata; e il tratto già fatto resta a terra,
  all'altezza della strada.
- **La freccia più fluida**: segue la velocità vera invece di rincorrere la
  posizione, quindi non va più ora avanti ora indietro rispetto a dove sei;
  in frenata rallenta con te.
- **Lo zoom giusto**: in auto la mappa 3D non è più troppo vicina, e in
  strada non si allontana più troppo.
- **Android Auto**: a destra c'è di nuovo la striscia del traffico, con le
  code colorate e i minuti in più; e con lo schermo diviso a metà le
  indicazioni nel riquadro di sinistra non si tagliano più.
- **CarPlay**: sullo schermo piccolo c'è la riga della batteria (batteria
  ora → all'arrivo), e nella scelta delle strade la mappa inquadra il
  viaggio invece di mezza Italia.

## 1.18.14

_App GdAHome._

**Nell'app, il navigatore:**

- **Le strade fra cui scegliere anche in macchina**: calcolato il viaggio,
  Android Auto e CarPlay mostrano le stesse strade del telefono — più
  rapida, risparmia energia, tempo simile, più lenta — con durata, da dove
  passa, chilometri, batteria all'arrivo, consumo, pedaggio e traffico.
  Toccandone una la si sceglie anche sul telefono; «Avvia» parte. Una meta
  scelta sullo schermo dell'auto mostra prima le strade; a voce si parte
  subito, come prima.
- **La freccia nel «3D aumentato»**: col simbolo «freccia» scelto, in guida
  c'è la freccia arancione e non più l'auto rossa.
- **Le frecce sul percorso** nel «3D aumentato» puntano in avanti, e la
  linea non si interrompe più spostando la mappa lontano dall'auto: continua,
  con il traffico.
- **In guida sul telefono la riga dell'auto**: sotto l'ora d'arrivo, come
  nella scheda di Android Auto, batteria, chilometri che restano, batteria
  all'arrivo e meteo in una riga.
- **Il «3D aumentato» più bello e più leggibile alla guida**: palazzi
  diversi tra loro (facciate con persiane, balconi, palazzi d'epoca, anni
  '70; i colori delle città italiane, coppi e terrazzi), niente più palazzi
  «vuoti» o tetti sospesi, torri che non si deformano, ombre morbide, alberi
  dipinti; palazzi e alberi non si spengono e riaccendono più. I palazzi
  diventano trasparenti solo dove coprono l'auto, e la linea si vede meglio
  in galleria.
- **La strada già fatta resta disegnata** in guida, anche dopo un ricalcolo.
- **Agli svincoli** la freccia bianca della manovra sta sulla linea blu.
- **Android Auto**: il 3D inquadra l'auto più vicino e più dall'alto, gli
  autovelox si vedono solo quando sono vicini, e a schermo diviso la riga del
  viaggio sta intera.
- **CarPlay**: nella scelta delle strade il «+7 min traffico» non va più a
  capo a metà.

## 1.18.13

_App GdAHome e Home Assistant._

**Nell'app, il navigatore su Android Auto:**

- **Il «3D aumentato» anche in macchina**: con la visuale «3D aumentato»
  scelta sul telefono, sullo schermo dell'auto c'è la stessa scena: viadotti
  in quota, alberi, edifici, il percorso all'altezza della strada e l'auto in
  3D. Se il telefono non ce la fa, l'auto torna da sola alla mappa di sempre.
- **Il percorso non sparisce più**: ripartendo dopo un arrivo senza toccare
  «Fine», la linea blu poteva mancare mentre le indicazioni continuavano.
  Adesso c'è sempre, e se un aggiornamento va perso torna da sola.
- **Gli svincoli**: la freccia della manovra all'uscita non fa più lo
  zig-zag; resta sulla corsia giusta e poi segue la rampa.
- **Batteria e meteo nella scheda dell'arrivo**: batteria, chilometri che
  restano, batteria all'arrivo e meteo stanno sotto il tempo e l'ora
  d'arrivo, invece che in una barra sopra la mappa.
- **Il simbolo scelto**: la freccia si vede anche con il «3D aumentato».
- **Le impostazioni dall'auto**: la mappa (vista, «3D aumentato», simbolo
  dell'auto, ZTL sulla mappa), l'audio (cosa si sente, volume e velocità
  della voce) e ogni avviso uno per uno — autovelox, tutor, ZTL, limite,
  polizia, incidenti… — a voce, col beep, solo sullo schermo o spento.

**Nell'app, l'orologio:**

- **Tutti i dispositivi al polso**: su Apple Watch e Wear OS se ne vedevano
  sei; adesso la lista scorre e ci sono tutti.
- **Il gruppo di luci parte**: un'azione che accende o spegne più luci
  insieme parte anche dall'orologio e dall'auto, senza aprire l'app.
- **L'Apple Watch non resta bloccato**: se il telefono non risponde a un
  tocco, dopo dieci secondi lo dice e i tasti tornano.

**In Home Assistant:**

- **La finestra nuova per tutti gli elettrodomestici**: lo stile della 1.18.12
  — lo stato in grande, l'energia con le barre, i numeri grandi, i comandi —
  c'era solo per quelli collegati a un'integrazione, come una lavatrice LG.
  Adesso ce l'hanno tutti, anche una lavastoviglie con la presa smart e i
  sensori messi a mano.
- **La plancia a muro sui pannelli da 4 pollici**: niente più lampi chiari a
  ogni aggiornamento e meno lavoro per il pannello. Si ridisegna solo quello
  che cambia, e sui pannelli piccoli gli effetti più pesanti sono spenti.

## 1.18.12.2

_Solo l'app Android: Home Assistant e l'iPhone non cambiano._

- **La correzione della 1.18.12.1, nel Play Store**: la 1.18.12.1 non era
  entrata nel negozio, perché il suo numero di costruzione l'aveva già preso
  l'orologio Wear OS. Adesso telefono e orologio hanno numeri che non si
  incontrano più, e l'app che si apre di nuovo arriva davvero.

## 1.18.12.1

_Solo l'app Android: Home Assistant e l'iPhone non cambiano._

- **L'app su Android si apre di nuovo**: la 1.18.12 si chiudeva appena
  aperta, prima di qualunque schermata. Una parte di Android che l'app usa
  per lavorare in sottofondo veniva tagliata quando si preparava il pacchetto
  per il Play Store, e all'apertura mancava. Adesso c'è, e prima di ogni
  versione una prova apre l'app su un emulatore Android.

## 1.18.12

_App GdAHome e Home Assistant._

**Nell'app:**

- **Il navigatore in «3D aumentato»**: una visuale nuova accanto a 2D, 3D e
  Immersiva. In guida si vedono i viadotti e i cavalcavia sollevati davvero,
  con i piloni, i parapetti e l'ombra sotto, gli svincoli a più piani con le
  rampe che salgono, le gallerie con gli imbocchi, gli alberi e gli edifici
  con le finestre accese di notte. Il percorso è un nastro che sale sui ponti,
  e l'auto resta sempre visibile, anche sotto un cavalcavia. Autovelox,
  segnalazioni, soste e tappe stanno sul viadotto e si toccano anche lì. Se
  il telefono non ce la fa, il navigatore torna da solo alla visuale di
  prima. Su Android Auto e CarPlay la mappa prende lo stesso aspetto.
- **Chi è di casa, sulla mappa dell'auto**: le persone che condividono la
  posizione compaiono con il loro segnalino anche su Android Auto e CarPlay,
  e in «3D aumentato», così mentre guidi vedi dove sono senza prendere il
  telefono.
- **Il navigatore in orizzontale**: il cruscotto di guida sta in un pannello
  a sinistra e non esce più dallo schermo, su telefoni e tablet.
- **Le notifiche sono di GdAHome Premium**: senza, al telefono arrivano solo
  gli avvisi di sicurezza — fumo, gas, monossido, allagamento, antifurto
  scattato e campanello. Nella pagina Notifiche le altre voci hanno il
  lucchetto.
- **La Salute, per ora solo su iPhone**: su Android la pagina Salute torna
  quando Google avrà approvato i permessi di Health Connect. Le misure già
  arrivate a casa restano nella plancia.

**In Home Assistant:**

- **La finestra degli elettrodomestici, ridisegnata**: «non si capisce
  nulla». Una lavatrice LG diceva «Total time», «Delayed end», «Operation
  start», lo stato «spinning» e sei caselle col nome tagliato. Adesso, sotto
  la scheda, lo stato in grande («Centrifuga»), l'energia con le sue barre
  da oggi al totale, gli altri numeri grandi uno accanto all'altro, e i
  comandi: «Avvia · Ferma · Spegni» come tasti, levette che dicono «Acceso»
  o «Spento», la fine programmata col meno e il più. Bianco, ombre leggere e
  un colore solo. Le parole delle integrazioni sono in italiano, i numeri
  hanno la virgola e l'ultimo ciclo non si ripete più.
- **La ricarica notturna legge la batteria dell'auto**: «perché dice dal 60%
  se ho la batteria al 19%?». La stima e la partenza della ricarica
  prendevano il numero di evcc, che spesso non sa quanto è carica l'auto.
  Adesso vale il sensore dell'auto, lo stesso della pagina Auto; evcc conta
  solo se l'auto non risponde. «Ci arriva?» dice il vero: «No: alle 05:00
  sarà al 74%».
- **Aggiornamenti bloccati dal Marketplace**: «Home Assistant ha rifiutato:
  Open the Marketplace…» adesso si legge in italiano, con cosa fare: aprire il
  Marketplace dal menu di Home Assistant e accettare l'avviso.
- **Notifiche solo per Premium**: l'add-on in Base manda al telefono solo gli
  avvisi di sicurezza, e la notifica di prova prova quelli. Nella console la
  tabella Base e Premium lo dice.
- **Il movimento con la casa vuota, una volta sola**: «mi arrivavano
  notifiche di continuo […] a casa c'era mia suocera». Adesso il primo
  movimento si dice, poi per mezz'ora niente; se in casa ci si muove di
  continuo vuol dire che qualcuno c'è, e il movimento tace finché la casa non
  resta ferma per ore o non torna qualcuno. Sotto la notifica c'è il tasto
  «C'è qualcuno», che lo zittisce finché non torna qualcuno. E a chi è in casa
  non si propone di spegnere luci, clima e musica.
- **Il tempo d'uscita, come l'antifurto**: «ed io sono dentro». Il telefono
  diceva «uscito» e nello stesso minuto si accendevano presenza, corridoio e
  letto: quattro notifiche «casa vuota» e «porta aperta, uscita l'ultima
  persona». Adesso la casa è vuota davvero quando resta ferma dieci minuti
  dopo l'ultima uscita: ogni movimento li fa ripartire, e un letto o una
  stanza occupati dicono che qualcuno c'è. Chi esce davvero riceve la porta
  lasciata aperta dieci minuti dopo, e il primo movimento come prima.
- **Il termometro del giardino non è una stanza**: niente «fa freddo» né
  «accendo il clima» da un sensore fuori casa. Si riconosce dal nome e
  dall'area (Giardino, Terrazzo, Balcone, Esterno…), dalla spunta
  «All'aperto» della stanza, dalla stazione meteo della testata e dai servizi
  meteo. Le notifiche dell'assistente si spengono dalla pagina Notifiche
  dell'app.
- **«Non rispondono» solo quando è vero**: un dispositivo conta solo se non
  risponde da almeno mezz'ora, non durante un riavvio di Home Assistant. I
  sensori a pile e quelli che si risvegliano da soli si dicono dopo un giorno
  intero, i dispositivi messi da parte nella pagina «Non connessi» non si
  contano, e l'avviso delle dieci arriva in una notifica sola e non si ripete
  ogni mattina con lo stesso elenco. In Home la tessera aspetta un quarto
  d'ora.
- **Chi è in casa, come lo vede la plancia**: «mi dà casa vuota anche quando
  mia moglie è a casa». L'add-on guarda le stesse persone della plancia, con
  l'entità scelta lì (anche il telefono), le zone che si chiamano «Casa» e il
  Wi‑Fi di casa. Arrivi e uscite tornano anche per una persona che Home
  Assistant ha rinominato.

## 1.18.11.2

_Solo Home Assistant: l'app sul telefono non cambia._

- **Il campanello arriva sempre**: «le notifiche del Ring prima arrivavano
  ogni tanto, adesso non arrivano più». Ogni telefono riceve al massimo trenta
  notifiche all'ora, e il campanello contava fra quelle: in una casa con tante
  telecamere i movimenti riempivano l'ora, e dopo il campanello si perdeva
  senza dirlo. Adesso campanello, antifurto, allarmi e blackout passano
  sempre. Il campanello scelto nel Citofono suona anche la prima volta,
  l'apertura della Ring Intercom non suona più come un campanello, e lo
  stesso campanello visto da due entità suona una volta sola.
- **Il registro dice perché**: per ogni campanello il registro dell'add-on
  scrive da dove è arrivato, a quanti telefoni è partito e, telefono per
  telefono, perché no (voce spenta, telefono senza utente, già detta…).
- **Collega l'app GdAHome**: nella console il QR serve all'app, e la pagina
  adesso lo dice. Prima si sceglie per chi è, e solo dopo si genera il QR:
  senza una persona il codice non nasce, anche se lo si chiede all'add-on
  per altre strade. La console è più ordinata: i telefoni con la loro icona e
  «Collegato adesso», il menu ⋯ per rinominare o togliere, Base e Premium
  affiancati.
- **Flusso energetico: i cerchi scrivono uguale**: «Locale tecnico» aveva i
  caratteri più grandi degli altri, perché il nome va su due righe. Adesso i
  cerchi della stessa fila hanno numeri e nomi della stessa misura, su
  telefono, tablet e computer.

## 1.18.11.1

_Solo Home Assistant: l'app sul telefono non cambia._

- **Alexa dice solo quello che hai scelto**: «arrivano le notifiche su Alexa
  anche se non ho selezionato quella notifica». Il ponte guardava solo i
  gruppi di Config › Alexa (Urgenti, Sicurezza, Casa, Persone…) e non le
  voci spente nella pagina Notifiche dell'app: un «elettrodomestico finito»
  spento sul telefono, Alexa lo diceva lo stesso. Adesso un Echo dice una
  notifica solo se il suo gruppo è acceso in Config **e** almeno un telefono
  della casa la riceve, con le stesse persone scelte, gli stessi orari del
  movimento e la stessa soglia del costo. Gli arrivi non annunciano più chi
  nessun telefono segue, e il movimento di giorno con la casa piena non
  parla più. E il gruppo «Da automazioni di Home Assistant», che si vedeva
  nel Config ma non faceva mai parlare gli Echo, adesso funziona.
- **Il più e il meno del Clima vanno di mezzo grado**: sulla card di una
  stanza il «+» saltava di un grado intero, mentre la finestra del
  termostato andava di 0,5°. Adesso tutti i più e meno dei gradi (card,
  widget della Home, pannello a muro, comando rapido, stufe) usano lo stesso
  passo: quello dell'apparecchio, se no mezzo grado.
- **Pannello a muro: la pagina Clima si apre anche sul Termostato**: «Si apre
  su» ha la terza scelta, 🌡️ Termostato, e resta salvata.
- **Pannello a muro: i riquadri si allargano**: «ho lasciato solo l'antifurto
  ma rimane piccolo e non si espande». Il numero di riquadri scelto (6, 8, 12) è il massimo, non la misura: un riquadro solo riempie la pagina, due la
  dividono, tre o quattro fanno 2×2, e i posti vuoti in fondo non si
  disegnano più. Sul 4" l'antifurto da solo mostra la card intera, con lo
  stato, «2 di 3 inserite» e i tasti di ogni area.

## 1.18.11

_App GdAHome e Home Assistant._

**Nell'app:**

- **Una notifica non apre più Safari su «127.0.0.1»**: toccando un avviso,
  per esempio il movimento di una telecamera, l'iPhone poteva aprire Safari
  su un indirizzo interno che non porta da nessuna parte. Adesso la notifica
  apre sempre la plancia dentro l'app.
- **I termini di servizio**: su Android «Termini d'uso» nella schermata
  Premium apre gdahome.org/termini.html; su iPhone restano quelli di Apple.
- Gli acquisti su iPhone usano la versione aggiornata del componente di Apple.

**In Home Assistant:**

- **Si sposta tutto, dal Config.** In ogni sezione del Config c'è
  l'«Anteprima»: la sezione vera, coi dati veri, dove si trascinano i
  riquadri e gli elementi degli elenchi (col mouse, col dito o con la
  tastiera), si nascondono con 👁, e «Salva · N» la rende così sulla plancia.
  Si sceglie se sistemare la vista del 📱 telefono o del 🖥️ computer:
  ognuno ha la sua. Dall'anteprima non parte nessun comando alla casa, e
  uscendo senza salvare lo chiede. Sulla plancia non c'è nessuna matita:
  si guarda e basta. Anche l'ordine della barra si trascina, nel Config.
- **Si spostano anche i pezzi dei disegni**: i collettori e il serbatoio del
  solare termico, i cerchi del flusso energetico (anche i carichi e le
  stanze), lo scaldabagno, la caldaia, la stufa, l'UPS e le zone
  dell'irrigazione. I tubi, i cavi e le linee si ridisegnano mentre trascini,
  e le misure si scostano dai pezzi spostati. Se non sposti niente, i disegni
  restano esattamente quelli di prima. In Impostazioni, «Disposizioni
  salvate» e «Disegni salvati» elencano quello che hai cambiato, con
  «Ripristina».
- **Il clima rifatto**: la finestra del termostato più chiara, il Programma
  che si legge, il report del clima come scheda e non più come finestra.
- **L'auto legge quello che le dai**: un'integrazione che prende i dati dal
  portale europeo (EU Data Act), come quella delle Cupra, adesso arriva tutta
  sulla pagina Auto. La batteria 12 V in volt («12,3 V», non «12%»), il
  contachilometri al posto dell'autonomia se l'autonomia non c'è, i km del
  giorno dalla cronologia anche senza statistiche, la temperatura esterna e
  l'ora in cui l'auto ha mandato i dati. Nel Config il campo dice «Batteria
  di trazione (%), non la 12 V».
- Una pagina personalizzata si apre già disposta, senza mostrare per un
  attimo quella di serie; nel Config torna il ✏️ per rinominare le voci della
  barra; con una tavolozza scelta anche la barra in basso prende i suoi colori.

## 1.18.10

_App GdAHome e Home Assistant._

**Nell'app** (Salute: più misure, il sonno, e le misure anche ad app chiusa):

- **Le misure vanno a casa anche ad app chiusa**: «Salute non prende i dati»
  quando GdAHome non era aperta. Su iPhone, quando Apple Salute ha un dato
  nuovo, l'iPhone sveglia l'app per qualche secondo e lei lo manda alla casa
  (i tempi li decide iOS, di solito circa una volta l'ora; a telefono
  bloccato si aspetta lo sblocco). Su Android un giro ogni mezz'ora, con la
  rete, se Health Connect permette la lettura in background. Nella schermata
  Salute c'è l'interruttore «Manda anche ad app chiusa», acceso di serie, e
  l'ora dell'ultimo invio. Una lettura vuota non cancella mai le misure già
  in casa, e il lucchetto col volto resta: se l'app si è svegliata da sola,
  lo chiede quando la apri.
- **Il sonno dall'Apple Watch si legge**: si chiedeva solo «addormentato»
  senza fase, e il Watch scrive le fasi (essenziale, profondo, REM): una
  notte col Watch non arrivava mai. Senza Watch vale il «a letto» degli orari
  di Riposo, come in Salute.
- **Misure nuove, di oggi**: distanza a piedi, piani saliti, minuti di
  esercizio e ore in piedi (iPhone), calorie a riposo. Accese di serie; il
  permesso si chiede una volta.

**In Home Assistant:**

- **La pagina Salute ha l'Attività**: Movimento, Esercizio e In piedi coi
  colori dell'Apple Watch, le calorie a riposo e il totale; sotto i passi la
  distanza e i piani. Il ponte scrive i cinque sensori nuovi. In fondo alla
  pagina si legge «Apple Salute o Health Connect», non solo Health Connect.
- **La finestra del termostato scorre sul telefono, e il suo fondo resta
  sopra la barra in basso**: «non c'è lo scroll, non vedo le cose sotto». La
  finestra (gradi, modalità, Spegni/Accendi, il Programma) era alta l'88%
  dello schermo e centrata, sotto la barra delle sezioni: su un telefono
  basso, o nell'app, il Programma finiva dietro la barra e non c'era niente
  da scorrere. Adesso la finestra si ferma sopra la barra (e sotto la fascia
  in cima), quello che non ci sta scorre dentro di lei senza trascinare la
  pagina, e aprendo il Programma la finestra lo porta in vista: «Salva il
  programma» si raggiunge sempre.
- **Le fasce del Programma si leggono anche su un telefono stretto**: a 360
  punti e meno il secondo orario finiva sotto il «−» dei gradi. Gli orari
  non si stringono più sotto la loro misura e, se la riga non basta, gradi e
  cestino scendono insieme sulla riga sotto.

## 1.18.9.2

_App GdAHome e Home Assistant._

**Nell'app** (Salute: l'ultimo valore, la data, e la casa che dice di no):

- **Battito, ossigeno e battito a riposo si cercano per 30 giorni**, non più
  2 o 7: «in Salute il battito c'è, 73 il 1° novembre, ma l'app non lo vede».
  Pressione, peso e massa grassa restano a 45 giorni, il tetto oltre cui il
  ponte non scrive una misura (`VECCHIA` in `ponte/src/il-corpo-dal-telefono.js`).
  Si cerca a scalini (un giorno, una settimana, la finestra) per non chiedere
  migliaia di battiti a un Apple Watch.
- **Il sonno è l'ultima notte**, fino a 3 giorni indietro: un orologio rimasto
  a caricare stanotte non fa sparire quella di ieri. E un pisolino non è la
  notte: i tratti della stessa notte si uniscono, anche con un risveglio
  lungo, e vale l'ultimo sonno di almeno tre ore. Prima un pisolino dalle 17:30
  alle 18:30 diventava «l'ultima notte» di un'ora al posto delle otto vere;
  chi lavora di notte e dorme di giorno conta lo stesso.
- **La data accanto al valore** quando non è di oggi: «73 bpm · 1 nov»,
  «ieri», come nella plancia.
- **Una misura scelta che non arriva lo dice** sotto la riga, con dove
  guardare: Impostazioni › Salute › Accesso ai dati e dispositivi › GdAHome
  (Health Connect › Autorizzazioni app su Android). Apple non dice mai se il
  permesso di lettura c'è: si dicono tutte e due le possibilità.
- **La casa che non accetta le misure si vede**: senza GdAHome Premium, o col
  telefono non intestato a un utente di Home Assistant, la pagina lo scrive
  sotto l'interruttore («Acceso, ma la casa non accetta le misure») con il
  perché; prima l'errore si perdeva.

**In Home Assistant:**

- **La valvola nella finestra del Clima della Home:** «qui sarebbe carino
  avere le % di apertura valvola». Ogni riga della finestra che si apre dalla
  tessera Clima dice quanto è aperta la valvola accanto allo stato («Scalda ·
  valvola 64%»), con la stessa lettura della card del Clima e del report: la
  casella «Valvola» dell'unità, o gli attributi del termostato. Senza valvola
  la riga resta com'era; con una casella che non risponde dice «valvola —».
  Si aggiorna mentre la finestra è aperta. E al buio le schede accese della
  finestra non sono più chiare con le scritte bianche sopra: restano arancio
  o azzurre, ma scure, e il nome e i gradi si leggono.
- **Il programma del clima si salva e si rilegge com'è, e decide subito:**
  «sembra che non salva il programma», «se ricarichi la pagina ti cambia
  l'orario», «anche il target non cambia». La finestra del termostato si
  apriva prima che la casa avesse risposto con le sue automazioni: il
  programma nasceva da quello di serie (06:30–08:30 21°, 17:00–22:30 20,5°,
  fuori 17°) e restava quello anche quando arrivava il programma vero, che
  così sembrava perso — e chi salvava salvava sopra quello di serie. Adesso
  la finestra aspetta la casa («Leggo il programma da Home Assistant…»),
  mostra sempre quello che Home Assistant ha finché non lo si tocca, e
  quello appena salvato resta in vista finché la casa non lo conferma. Il
  ponte, dopo aver scritto, aspetta che Home Assistant abbia ricaricato
  l'automazione (prima rileggeva quella vecchia e la teneva trenta secondi)
  e, **solo quando Home Assistant ha davvero quella appena scritta**, la fa
  decidere subito: il termostato prende i gradi della fascia di adesso, non
  solo al prossimo cambio. Se Home Assistant non l'ha ancora ricaricata non
  scatta niente (farebbe scattare quella vecchia) e la finestra non dice
  «aggiornato»: dice che è salvato, che i gradi cambiano al prossimo cambio
  di fascia, e rilegge da sola poco dopo. Lo stesso quando si riaccende
  «Programma attivo». Sotto il tasto un riquadro dice com'è andata: salvato
  e quanti gradi valgono adesso (con l'ora di Home Assistant, anche da un
  telefono in un altro fuso), che c'è una finestra aperta e il termostato
  resta spento, oppure perché non si è salvato (le modifiche restano).
  - Se la casa non risponde la finestra non resta su «Leggo…»: dice perché,
    ha «Riprova» e riprova da sola dopo qualche secondo.
  - Un programma della plancia che qualcuno ha toccato in Home Assistant, e
    che quindi qui non si legge più, non viene mostrato come il programma di
    serie: la finestra lo dice e lo si può rifare da qui, sopra quello, con
    lo stesso id. Se a comandare il termostato è un'automazione di qualcun
    altro, si avvisa prima di crearne una seconda. Dopo «Crea comunque» o
    «Rifallo da qui» l'avviso non torna mentre la casa rilegge, e i
    salvataggi seguenti scrivono sullo stesso programma, non su un altro.
  - Altri programmi per lo stesso termostato fra le Automazioni, anche
    quelli che non si leggono: la finestra li conta («un altro programma»,
    «altri 2 programmi») — cambiano i gradi anche loro. Conta come programma
    solo un'automazione che a un orario dà gradi o modo al termostato; una
    che lo tocca e basta (per esempio «spegni tutto alle 23») ha solo una
    nota discreta, non blocca e non va tolta.
  - Il nuovo tentativo dopo una lettura andata male rilegge solo l'elenco,
    senza rifare le proposte; e a finestra chiusa non parte più. L'ora di
    Home Assistant non fa aspettare l'elenco più di tre secondi.
  - Chiudendo la finestra con modifiche non salvate la prima volta avvisa
    «Hai modifiche non salvate», la seconda le scarta: riaprendo si vede
    quello che ha Home Assistant, non una bozza dimenticata.
- **Quanti telefoni, per versione dell'app:** l'add-on dice al tramite —
  appena collegato e poi ogni ora — quanti telefoni ha visto nella settimana,
  per negozio e versione dell'app. Solo numeri, senza nomi, modelli o
  identificativi, e il tramite li tiene solo in memoria. L'informativa lo
  scrive.
- **Report del clima: i climatizzatori senza valvola né presa.** «Continua a
  non funzionare, i dati storici non mi da il valore»: quattro split, giugno,
  «Impianto 0 min» e barre vuote, come se non avessero mai lavorato.
  - **«Non noto» non è zero.** Quando nessuna fonte sa le ore (né l'archivio,
    né la storia, né le statistiche di valvole, consumi o caldaia) la tessera
    dell'impianto dice «—» e «non noto», e al posto delle barre vuote c'è un
    riquadro che lo spiega; nei periodi misti le colonne dei giorni che non
    si sanno sono tratteggiate.
  - **I consumi del climatizzatore si trovano da soli.** Molti split
    pubblicano la loro potenza o la loro energia sullo stesso dispositivo
    del `climate`, e Home Assistant ne tiene le statistiche per sempre. Il
    report li prende dal registro dei dispositivi — solo quelli dello stesso
    dispositivo e con le statistiche, prima la potenza poi l'energia — e ne
    ricava le ore e i kWh di ogni stanza, segnati «dai consumi del
    climatizzatore». La presa scritta nella scheda vince sempre.
  - **Dall'energia, non solo dai watt.** Un contatore in kWh dà le ore con
    consumo (sopra i 30 Wh in un'ora) e i kWh del periodo.
  - **Nella storia recente** uno split che non dice `hvac_action` conta le
    ore coi suoi watt, invece di confrontare la stanza con l'obiettivo; e il
    ponte mette da parte ogni notte quelle ore vere, coi consumi trovati.
  - **Due zone dello stesso multisplit** con un solo sensore sul dispositivo:
    quei watt sono della macchina, non di una stanza. Non si danno a tutte
    e due (sarebbero il doppio): per quelle stanze le ore restano «non
    note», e la nota del report dice quale sensore e perché.
  - **Le statistiche si chiedono già in W e in kWh**: chi ha un sensore in
    kW, o in MWh, ha i numeri giusti e non mille volte tanto.
  - **I giorni già messi da parte** dalla 1.18.9.1 si rifanno col conto
    nuovo finché la storia di Home Assistant li ha; quelli più vecchi
    restano com'erano, segnati col conto con cui sono nati. Rifacendo un
    giorno si cambiano solo gli impianti rifatti (gli altri restano), il
    giorno che la storia ha solo a metà non si rifà, e i giorni senza niente
    si ricordano anche dopo un riavvio.
  - **Nella scheda dell'unità** (Config › Clima) il sensore trovato si vede
    sotto «Entità consumo»; «Usa questo» c'è solo per un sensore di potenza
    di quella zona. Un contatore di energia (kWh) qui non va — la casella
    vuole i watt, e un contatore non dice mai «acceso» — e lo si dice.
  - Quando non c'è proprio niente, la nota dice cosa serve per le ore dei
    mesi passati: un sensore di consumo del climatizzatore o una presa smart.

## 1.18.9.1

_Solo Home Assistant: l'app sul telefono non cambia._

- **Il report del clima anche sui mesi passati:** «recupera anche dati
  storici altrimenti non ha senso». Il luglio scorso diceva «Nessun dato in
  questo periodo»: Home Assistant tiene la storia dettagliata di solito dieci
  giorni, e il report leggeva solo quella. Adesso le fonti sono tre, giorno
  per giorno e in quest'ordine:
  - **l'archivio di GdAHome**: ogni ora l'add-on riassume i giorni chiusi che
    la storia ha ancora (alla prima accensione tutti quelli che trova) e li
    tiene in `/data/clima-storico.json` — tre anni di giorni, sessanta di ore
    per ora. È lo stesso conto del report: ore di richiesta, accesa, comfort,
    valvola, temperatura, caldaia con le accensioni;
  - **la storia** di Home Assistant, per i giorni che ha;
  - **le statistiche a lungo termine**, che Home Assistant tiene per sempre
    ma solo dei sensori numerici: la temperatura dal sensore della stanza,
    l'apertura della valvola, i watt della presa del climatizzatore e i
    numeri della caldaia (watt, ore di funzionamento, gas o energia). Lì non
    c'è `hvac_action`: le ore di richiesta sono **stimate** dalla valvola
    aperta o dai watt, e il report lo scrive accanto alla stanza («dalla
    valvola», «dai consumi») e in fondo. Le accensioni della caldaia da una
    media d'ora non si contano («accensioni non note»), al loro posto c'è
    quanto ha consumato. Una stanza senza valvola né watt dice «richiesta non
    nota» e la sua temperatura; una pompa di calore conosciuta solo dai watt
    raffresca da maggio a settembre e scalda gli altri mesi, e il report lo
    dice.
    Quando nessuna fonte sa niente il report spiega perché e cosa serve, e che
    da adesso quei periodi restano. Una stanza la cui richiesta si sa solo per
    alcuni giorni del periodo porta «dati parziali».
- **Salute: le misure dell'app e quelle del telefono sono una persona
  sola.** «Ora va tutto con il nuovo aggiornamento, però non vanno nella
  plancia.» Sullo stesso iPhone scrivevano in due: GdAHome con le misure di
  Apple Salute («Marco Steps», «Marco Heart rate»…) e l'app di Home Assistant
  col contapassi («iPhone di marco Steps», e i sensori con «Health» nel
  nome). La pagina Salute ne faceva tre persone, e la prima che si vedeva
  non era quella con le misure dell'app. Adesso un telefono che porta il
  nome di chi manda le misure con GdAHome («iPhone di Marco», «Pixel 8 di
  Marco», «Marco's iPhone») entra nella sua scheda: per ogni misura vale
  quella di GdAHome, le altre arrivano dal telefono, e i giorni passati dei
  passi e del peso li dà il sensore che li ha.
- **Salute: un no del ponte si legge nel registro dell'add-on.** Se un
  telefono manda le misure e la casa le rifiuta — il telefono non è intestato
  a un utente di Home Assistant, o la casa non ha GdAHome Premium — il
  registro lo dice una volta, senza nomi né valori.

## 1.18.9

_App GdAHome e Home Assistant._

- **App per iPhone: la Salute chiede davvero il permesso.** «Il telefono non
  ha dato il permesso di leggere la salute», e GdAHome non compariva fra le
  Fonti di Salute. Non era il telefono: l'app della 1.18.8 sull'App Store era
  firmata senza il permesso di Apple per HealthKit — la costruzione per il
  negozio, accendendo CarPlay, ne sostituiva i permessi invece di
  aggiungerlo. Adesso CarPlay si aggiunge agli altri, e la costruzione si
  ferma se nella firma manca la Salute. Con l'app nuova l'interruttore «Manda
  le misure alla casa» fa comparire la richiesta dell'iPhone.
- **Navigatore: il traffico allunga l'arrivo.** Il tempo di percorrenza e l'ora
  d'arrivo contano il ritardo delle code; a lato della guida la striscia del
  traffico con i minuti di ogni coda e il punto in cui si è. Su CarPlay il
  ritardo «+N min» sotto il tachimetro, arancio o rosso come sul telefono.

- **Il report del riscaldamento e del raffrescamento:** «report
  giornaliero/mensile sulle varie stanze di quanto sono state accese, con che
  media di apertura valvola, quanto è stata accesa la caldaia». Nella pagina
  Clima c'è «📊 Report»: Riscaldamento e Raffrescamento, per giorno (ora per
  ora), settimana o mese (giorno per giorno) con le frecce per tornare
  indietro. In alto le ore della caldaia e le sue accensioni, le ore di
  richiesta di tutte le stanze, la temperatura in comfort con l'obiettivo in
  comfort — le ore accese con l'obiettivo sopra quello ridotto, così la notte
  abbassata non fa sembrare la casa troppo calda — e la valvola media; poi il
  grafico e le stanze in fila per ore di richiesta, con quanto sono rimaste
  accese, la valvola e la temperatura. Le unità che nel periodo non hanno mai
  lavorato per quell'impianto (la pompa di calore che ha solo raffrescato, nel
  Riscaldamento) non sono in elenco, e il report dice quante. I numeri vengono
  dalla storia di Home Assistant: la richiesta da `hvac_action`, la valvola
  dalla sua entità (la casella «Valvola» dell'unità) o dagli attributi del
  termostato, la caldaia dalla Gestione termica — con due caldaie si vedono
  tutte e due. Senza una caldaia il tempo dell'impianto è una stima (acceso
  quando almeno una stanza chiede) e il report lo scrive. Una stanza di cui
  Home Assistant ha registrato poco porta «dati parziali».
- **Ogni stanza ha il suo interruttore «Immagine», e il disegno del suo
  nome:** «perché le altre stanze non esce l'immagine nei riquadri? Esce solo
  l'ingresso». In Config › Home › Immagini dei riquadri › Stanze ogni stanza
  ha l'interruttore accanto a «🖼️ Immagine» (lo stesso sta nella scheda della
  stanza, in Config › Stanze). Acceso: l'immagine scelta a mano, se c'è,
  altrimenti il disegno del catalogo che il nome dice — «Cucina» la cucina,
  «Bagno piccolo» il bagno, «Cameretta» la cameretta, «Multimedia» il
  soggiorno, «Balcone cucina» il terrazzo — e, se il nome non basta, quello
  che dice l'icona; un nome che non si capisce resta col riquadro di sempre.
  Spento: nessuna immagine, né in Home né nelle Stanze, nella Temperatura o a
  muro; quella scelta a mano resta salvata e torna quando si riaccende. Di
  partenza è acceso solo dove un'immagine era già stata scelta:
  all'aggiornamento la Home non cambia. La riga dice cosa si vede: «Foto»,
  «Disegno», «Disegno automatico» o «Spenta». Il disegno automatico non si
  scrive nella configurazione, l'interruttore sì, addosso alla stanza.

## 1.18.8.1

_Solo Home Assistant: l'app sul telefono non cambia._

- **Il programma orario del clima, nella sua finestra (Premium):** «quando
  apri il termostato ti scegli gli orari delle fasce e le temperature».
  Nella finestra del termostato, sotto Spegni / Accendi, c'è «🗓️ Programma»:
  la giornata come una barra di 24 ore con le fasce colorate dai loro gradi
  e il prossimo cambio («alle 17:00 → 20,5°»). Ogni fascia ha la sua
  temperatura, a mezze ore e mezzi gradi; c'è la temperatura fuori dalle
  fasce, Lun – Ven e Sab – Dom con «Copia da Lun – Ven», e l'interruttore
  per sospenderlo. Si salva in Home Assistant come cronotermostato
  «Programma <stanza>», lo esegue lui e si ritrova nelle Automazioni; se per
  quel termostato c'era già un cronotermostato, si apre quello e diventa a
  fasce. Senza Premium si vede ma non si modifica. I cronotermostati di
  prima, a due temperature, non cambiano.
- **Il termostato in pausa dice quanti gradi aspetta:** nella finestra Clima
  della Home, un termostato acceso ma fermo («In pausa») non scriveva più la
  temperatura voluta. Adesso la riga dice «19,5° → 21°» (o la coppia caldo –
  freddo), che è proprio il perché è fermo.
- **Lo Sport si sceglie nelle segnalazioni (#353):** «manca nel feedback la
  sezione Sport da scegliere, e finisce in Config». La tendina «Sezione»
  prendeva solo le voci che in quel momento si vedevano nella barra: aperta
  dalla Config dell'app, dove la barra in fondo se ne va, offriva soltanto la
  Config. Adesso offre ogni sezione che c'è per chi guarda (Sport, Salute,
  Energia…), anche con la sua voce nascosta, e lascia fuori quelle spente. Lo
  Sport ha anche le sue voci in «Cosa»: le squadre seguite, le partite e i
  risultati, le classifiche.
- **Tessere che si nascondono quando è tutto spento (#355):** «quando nessun
  elettrodomestico è in moto il widget non si vede, recuperando spazio». In
  Config › Tessere della Home, sulle righe di Luci, Prese ed Elettrodomestici
  c'è «Solo quando qualcosa è acceso» («Solo quando uno è in funzione» per gli
  elettrodomestici). Con la casella accesa la tessera sparisce dalla Home
  quando è tutto spento e torna appena qualcosa si accende; le altre si
  ricompattano. Di serie è spenta: la Home resta quella di sempre.
- **Musica: «Cerca e ascolta» anche fuori dagli Echo (#347):** il riquadro
  in cima alla pagina Musica, che sugli Echo faceva già suonare un brano o
  una playlist per nome, adesso c'è anche sugli altri lettori. Su quelli che
  sanno cercare (Music Assistant) si scrive cosa ascoltare e si apre la
  libreria già sui risultati; su quelli che sanno solo sfogliare (Sonos) c'è
  «Sfoglia la libreria». Toccare un lettore nella finestra della Musica in
  Home apre già la sua scheda, come per gli elettrodomestici.
- **Gli Echo parlano anche con Alexa Devices (#376):** «non ho Alexa Media
  Player e non vorrei metterla». Gli Echo dell'integrazione Alexa Devices,
  quella che Home Assistant ha di suo, compaiono da soli in Config › Alexa
  accanto a quelli di Alexa Media Player, e dicono le notifiche, gli avvisi
  personalizzati e i messaggi della card «Messaggio». Per ognuno si sceglie
  se parla o fa l'annuncio, col suono prima. Spostare la musica sugli Echo e
  sfogliarne la libreria restano di Alexa Media Player.

## 1.18.8

_App GdAHome e Home Assistant._

L'app sul telefono raccoglie quello che è cambiato dalla 1.18.7; l'add-on è
quello della 1.18.7.30 con quattro correzioni.

- **Menu laterale fluido su Android:** «lo scroll del menu ha dei frame lag,
  non scorre fluido». A menu aperto fino in fondo la plancia dietro esce dalla
  scena (resta caricata), e il menu scorre senza scatti; torna com'era appena
  il menu comincia a chiudersi.
- **Plance nuove senza spegnere il tablet:** aprendo il menu, o tornando
  all'app, l'elenco delle plance si chiede di nuovo alla casa. Un tablet a
  muro sempre acceso vede subito la plancia aggiunta dalla console, e una
  tolta non si riapre. Un no di passaggio della casa, durante questa
  rilettura, non toglie la plancia che si sta guardando.
- **Premium legato alla casa:** l'abbonamento comprato dall'app porta con sé
  un'impronta della casa per cui si compra (non il suo nome), e il negozio la
  ridice a GdAHome: chi conosce il numero di un acquisto altrui non se lo
  porta sulla propria casa.
- **Gettone più robusto:** rimettere indietro l'orologio del telefono non
  allunga più un gettone già scaduto.
- **Colpo d'occhio, il popup delle telecamere:** «quando apro le telecamere
  ogni secondo si aprono e si chiude il popup». L'orologio dentro il popup
  cambia ogni secondo, e al primo aggiornamento della casa la pagina lo
  prendeva per qualcuno che aveva riscritto il popup: lo rifaceva da capo,
  con l'animazione d'apertura. Ora il popup resta aperto e fermo.
- **L'umidità dell'Aqara T1 (#352):** al posto dell'umidità compariva la
  batteria. Il sensore si chiama «temperature and humidity sensor», e anche
  la sua batteria e la sua pressione hanno «humidity» nel nome. Ora
  l'umidità la dice la classe del sensore; il nome conta solo per un sensore
  senza classe e in percentuale, e mai per una batteria. Vale per le stanze
  trovate da qui in avanti: chi l'ha già sbagliata la cambia una volta in
  Config › Temperatura.
- **La foto delle stanze in Home (#348):** la foto messa a una stanza si
  vedeva nella pagina Stanze e nella Temperatura, ma non sulla stessa stanza
  nel blocco della Home. Ora c'è anche lì, col nome e i gradi chiari sopra.
- **Telecamere con la sola entità (#356):** una telecamera ONVIF già in Home
  Assistant si aggiunge con la sola entità. Senza nome vale quello che ha in
  Home Assistant, l'entità si prende anche da un testo incollato col nome
  accanto, e invece di «Telecamera non valida» l'avviso dice cosa manca. Il
  campo dell'indirizzo RTSP è segnato come facoltativo.
- **Home Assistant:** tutto quello delle 1.18.7.17–1.18.7.30, qui sotto
  (Casa 3D, pianta dalle foto, catasto e DWG, Colpo d'occhio, ricarica
  notturna, Musica sul pannello da 4 pollici).

## 1.18.7.30

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, il riconoscitore degli arredi sul telefono:** «ci ha messo un
  sacco di tempo e poi non è riuscito». Il modello che riconosce gli arredi
  nelle foto delle stanze (21,7 MB) non passava dal filo dell'app, che
  chiude oltre i 16 MB a messaggio, e da fuori casa nemmeno dal centralino:
  la stessa storia del lettore DWG. Ora arriva a pezzi da 3 MB, uno alla
  volta, e la clessidra dice quanto manca («12 di 36 MB»): la prima volta
  sono 36 MB, poi l'app li tiene. Il riconoscimento gira in un lavoratore a
  parte, così la procedura resta libera e si tocca mentre guarda le foto. Se
  il riconoscitore non arriva, sotto l'avviso c'è la causa vera e il tasto
  «Riprova», che lo richiede e riguarda le foto rimaste senza.
- **Casa 3D, la planimetria disegnata al computer:** «hai fatto male la
  planimetria». Il disegno esportato da un CAD (muri di fuori tratteggiati,
  tramezzi a doppia riga, porte ad arco, finestre numerate, la scala, i
  balconi) passava per una pianta a muri pieni e ne uscivano una stanza e
  nessuna porta. Ora la pianta sceglie da sola come leggersi, da quante
  stanze ne vengono; sul disegno a righe gli archi delle porte diventano
  porte (e non spezzano più le stanze in stanzine), le finestre si
  riconoscono dal vetro disegnato nel muro, la scala dai gradini (il vano
  resta una stanza, con la scala dentro) e i balconi, chiusi solo da un
  parapetto fuori dai muri, restano fuori. Sulla pianta di prova: due
  appartamenti, dodici ambienti, undici porte, tredici finestre, la scala.
- **Casa 3D, il disimpegno con le quattro porte:** «ci sono 4 porte e tu
  hai fatto un macello». Nel disegno a righe il riconoscitore prendeva per
  porte due varchi che porte non sono: quello fra il capo di un tramezzo e il
  pilastro in fila con lui, e quello fra due capi di muro visti di traverso.
  Il disimpegno veniva spezzato in tre pezzi, con porte finte e un angolo
  senza stanza. Ora due capi di muro in fila chiudono una porta solo se sono
  lo stesso muro (stesso spessore, stessa faccia), un tramezzo che finisce
  davanti a un altro muro solo se quel muro lo copre da tutte e due le parti,
  e in un disegno che disegna le porte ad arco un varco senza arco è un
  passaggio: le due parti sono la stessa stanza. Il disimpegno è una stanza
  sola, con le sue cinque porte. E il quadrato nero davanti a una porta
  «che non c'è»: era la rientranza di 90 cm dove l'anta si apre, troppo
  piccola per la squadratura delle stanze, che la faceva muro; ora resta
  pavimento. La porta stessa è profonda quanto il muro, non un blocco di 70
  cm fra i due muri di fianco. La pianta si legge sempre a 2400 pixel di
  lato: quella piccola (il PNG del CAD a 1200) si ingrandisce prima, perché
  con meno di due pixel per cella le righe sottili e gli archi si perdevano
  e la stessa pianta veniva diversa da un telefono all'altro.
- **Casa 3D, eliminare un piano già fatto:** «come faccio ad eliminare un
  piano fatto?». Non si poteva: nel Config accanto a ogni piano c'era solo
  «Modifica». Ora c'è anche 🗑️, con la domanda prima: il piano se ne va con
  le sue stanze, gli arredi e i dispositivi, gli altri piani restano; senza
  piani la scheda torna a «Crea la tua casa».

## 1.18.7.29

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, la pianta dalle foto delle stanze:** la terza strada, accanto
  alla planimetria (foto, PDF, DWG) e al disegno a mano. Niente planimetria
  e niente misure: si elencano le stanze (quelle di Home Assistant sono già
  lì) e per ognuna si aggiungono le foto, intere, scattate dalla porta o
  dalla parete opposta. Le misure vengono dalle cose di misura nota che il
  riconoscitore vede (il forno da incasso è largo 60 cm, la lavastoviglie
  60, il WC 37, il condizionatore 85, il comodino 50) e dalla focale che il
  telefono scrive nella foto: due foto per stanza, una verso una parete e
  una verso quella di fianco, danno larghezza e profondità; quello che non
  torna si corregge a mano, e senza cose note restano le misure di serie del
  tipo di stanza. Le stanze si dispongono da sole in una pianta compatta,
  con le porte fra una stanza e l'altra, una finestra per stanza e la porta
  di casa; da lì si passa dai Muri come con qualunque planimetria, con gli
  arredi e i dispositivi delle foto già al loro posto. Si trascina una
  stanza sopra un'altra per scambiarle di posto.
- **Un'entità per ogni cosa riconosciuta:** accanto a una lampada a stelo,
  un frigorifero, un microonde, una TV o un elettrodomestico visti nella foto
  c'è il tasto ⚡, che ne fa un dispositivo da collegare a un'entità di Home
  Assistant (la lampada una luce, frigo e microonde una presa).

## 1.18.7.28

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, la pianta da una foto:** la scala si trova da sola dallo
  spessore dei muri esterni, e si può andare avanti senza segnare nessuna
  misura. Una quota scritta in centimetri («1092») o con la virgola al
  posto sbagliato si legge giusta (10,92 metri), e se la misura non torna
  coi muri lo dice, invece di dare una casa a striscia con un solo ambiente.
  Una foto troppo storta per essere raddrizzata resta com'è, senza
  stirarla.
- **Plancia a muro sul 4 pollici, la Musica:** il nome del lettore si
  legge intero (prima finiva sotto il tasto «Scegli»), Scegli, Radio e
  Gruppo stanno in colonna sulla destra, tutti dentro lo schermo, e tornano i
  preferiti del lettore, in una fila che scorre.
- **Ricarica notturna, «Ci arriva?» con la batteria vera:** quando evcc non
  sa quanto e' carica l'auto dice 0%, e il conto partiva da zero («No: alle
  05:00 sara' al 40%» con l'auto al 46%). Ora vale la batteria dell'auto, la
  stessa della pagina Auto.
- **Ricarica notturna, la potenza dalla wallbox di evcc:** il conto usa il
  massimo impostato su evcc (la corrente massima per le fasi), senza niente
  da scrivere; il campo a mano c'e' solo se evcc non lo dice.

## 1.18.7.27

_Solo Home Assistant: l'app sul telefono non cambia._

- **La foto della pianta dell'architetto coincide con la casa:** il foglio
  fotografato di sbieco si raddrizza anche in prospettiva (non solo
  girandolo), e i muri si leggono solo dove il grigio e' pieno. Sanitari,
  scale, piastrelle, scritte, quote e l'albero non diventano piu' muri; il
  riquadro col nome di una stanza non la spezza in due.
- **Porte, finestre e tramezzi dalla pianta:** il vetro disegnato nel vano
  fa la finestra, il vano vuoto la porta; i tramezzi sottili (anche a due
  righe) chiudono il bagno e separano le camere. Le stanzine (l'antibagno)
  restano stanze, con le loro porte; verso il portico a piastrelle la
  finestra e' una portafinestra; dove la pianta e' aperta (il corridoio
  sotto la scala) non compare un muro.
- **Le scale si riconoscono:** i gradini disegnati fra due muri diventano
  una scala nella Casa 3D, che sale verso il lato chiuso. La scala si puo'
  anche mettere a mano con «Arreda».
- **Elettrodomestici a mano nella Casa 3D:** lavatrice, asciugatrice,
  lavastoviglie e forno si inseriscono a mano e mostrano quando lavorano;
  le foto delle stanze riconoscono piu' cose.
- **Ricarica notturna, «Ci arriva?»:** dice se l'auto arriva alla
  percentuale impostata entro la fine della fascia, e a che ora; se non ci
  arriva, a quanto sara'. La potenza della wallbox si legge mentre carica o
  si scrive una volta.
- **Auto, Energia di oggi:** i km percorsi oggi e il consumo di oggi.
- **Colpo d'occhio:** il Config della sua plancia e' solo il suo.

## 1.18.7.26

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, una plancia aggiuntiva autonoma:** come il Colpo d'occhio, ha
  il suo Config (la scheda Casa 3D c'e' solo li') e nella testata il ⚙ per
  chi amministra. Nasce vuota e tutta sua, svincolata dalla principale:
  la principale non ha piu' la scheda Casa 3D e la console non la segna mai
  «casa 3D».
- **Il Config della Casa 3D e' solo quello 3D:** da ⚙ o dal menu, sulla
  plancia Casa 3D si apre la sua scheda, senza le schede della plancia
  classica.
- **La planimetria si modifica di nuovo:** nel Config ogni piano ha
  «Modifica», che riapre la procedura dai muri con le stanze, i nomi, i
  colori, gli arredi e i dispositivi di quel piano. Salvato, resta lui.
- **Colpo d'occhio, l'antifurto come nella plancia:** i modi su misura
  tengono la voce del select, il valore che dice «inserito» e il PIN. Se ne
  accende uno solo (prima due modi sulla stessa entità erano tutti e due
  «Attivato» e il tocco non mandava niente), il tocco manda il comando
  giusto, quello col PIN apre il tastierino, e il nome del modo acceso si
  legge anche sul tema scuro.
- **Casa 3D, la foto della pianta dell'architetto:** con una foto grande i
  muri campiti di grigio non si perdono piu' (si vedevano solo i bordi), e
  una quota o una riga che arriva al bordo del foglio non fa piu' sparire i
  muri come se fossero il tavolo sotto. Anche quando le quote arrivano fino
  al bordo della foto (prima spariva tutta la casa).

## 1.18.7.25

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, una plancia a se':** si vede solo sulla plancia creata dalla
  console come «Casa 3D», e non prende mai il posto della plancia
  principale. Chi l'aveva accesa li' per sbaglio ritrova la sua plancia.
  Via «Torna alla plancia», e dal Config la spunta «Mostra la plancia Casa
  3D» e «Apri in 3D»; in cima resta il ☰ per il menu laterale.

## 1.18.7.24

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, la visura del catasto:** la planimetria scaricata dal catasto
  (una scansione, con piu' piante sullo stesso foglio) ora diventa una casa.
  La scala 1:200 del catasto si prende dal foglio anche quando la scritta
  non si legge; se sul foglio ci sono piu' piante si sceglie quale fare; le
  altre unita' disegnate attorno restano fuori.
- **Casa 3D, sempre una via d'uscita:** «↩ Torna alla plancia» nella
  testata. Salvare la casa dal Config non la accende piu' al posto della
  plancia (per vederla c'e' «Apri in 3D», che adesso funziona).
- **Il ☰ della Casa 3D, del pannello a muro e del colpo d'occhio** apre la
  barra laterale di Home Assistant senza scoprire la plancia sotto.

## 1.18.7.23

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, il DWG dalla plancia in Home Assistant:** il lettore dei DWG
  non partiva mai («HTTP 401 senza credenziali»): la plancia scambiava il
  suo indirizzo dentro Home Assistant (`/api/hassio_ingress/…`) per una
  chiamata all'API e si rispondeva da sola di no. Ora passa; le chiamate
  vere all'API restano filtrate come prima.

## 1.18.7.22

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, il DWG nell'app:** il lettore dei DWG si scarica una volta
  sola, senza passare dalla cache, e parte anche nell'app sul telefono —
  dove finiva in «both async and sync fetching of the wasm failed». Se
  non arriva, sotto l'avviso c'è il codice della risposta.
- **Casa 3D, niente barra in basso:** sulla pagina della casa la barra
  delle sezioni e il tasto della voce non ci sono più (nell'app stavano a
  metà sopra la pagina, tagliandone il fondo). Si esce col ☰.

## 1.18.7.21

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, il DWG dal telefono:** il lettore dei DWG ora viaggia
  compresso (2,5 MB invece di 10,8), e da fuori casa non fa più cadere il
  collegamento. Se il lettore non arriva lo dice («Il lettore dei DWG non
  si è scaricato») invece di dare la colpa al disegno; e sotto ogni avviso
  del DWG e del PDF c'è, in piccolo, la causa vera dell'errore.

## 1.18.7.20

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, il DWG dall'app:** sul telefono usciva «Questo DWG non si
  legge» con qualunque disegno. Il motore che legge i DWG non arrivava dal
  ponte; ora arriva, e con lui il lettore dei PDF, il riconoscimento degli
  arredi nelle foto e la vista 3D, che si chiedevano allo stesso modo.
- **Casa 3D, «Crea la tua casa» su telefono e Fold:** scorre tutta la
  pagina. Prima la parte di sopra restava ferma e i dati scorrevano in una
  striscia piccola sotto il disegno; ora il disegno resta grande e il
  pannello si legge fino in fondo.

## 1.18.7.19

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D, la planimetria del catasto:** «Riconosci muri» trovava zero
  ambienti. I muri a doppia riga del catasto ora diventano muri veri, anche
  in una schermata a bassa risoluzione o ritagliata stretta; le scritte non
  diventano muri; il portone senza soglia non fa entrare il fuori; le
  finestre si riconoscono dal vetro nel vano.
- **Casa 3D, il PDF del catasto:** si carica direttamente. La prima pagina
  si apre sul dispositivo e la scala («Scala 1:200») si legge dal foglio;
  senza scala scritta si toccano i due capi di una misura.
- **Casa 3D, il DWG:** si sceglie il piano fra quelli del disegno, e i muri
  arrivano dagli strati giusti (viste, scale e quote restano fuori); le
  finestre dallo strato degli infissi, i basculanti e i portoni dalle porte.
  I nomi delle stanze arrivano dalle scritte del disegno, senza doppioni;
  cortili, giardini e terrazzi nascono già «fuori».
- **Casa 3D, senza planimetria:** la casa si disegna nella plancia: le
  misure del piano, e le stanze si dividono col «Muro dritto».
- **Energia:** nei mesi passati non compare più l'avviso «Produzione e
  consumi principali non disponibili» quando i numeri del mese ci sono.

## 1.18.7.18

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D:** una plancia nuova scelta come «Casa 3D» resta Casa 3D anche
  quando la casa non è ancora stata creata. Prima ricadeva nella plancia
  classica; ora mostra «La tua casa non c'è ancora» con il tasto «Crea la
  tua casa». Nel Config l'interruttore «Mostra la plancia Casa 3D» si usa
  anche prima di creare la casa.

## 1.18.7.17

_Solo Home Assistant: l'app sul telefono non cambia._

- **Casa 3D (Premium):** una plancia nuova con la casa in tre dimensioni.
  Esterno della villa o del palazzo, i piani, le stanze arredate e i
  dispositivi coi loro stati veri: si accendono le luci, si muovono le
  tapparelle, si guardano le telecamere. La casa si crea dal Config con
  «Crea la tua casa»: la pianta da una foto della planimetria, le foto delle
  stanze per proporre arredi e punti luce, e i dispositivi da collegare.
- **Colpo d'occhio:** le telecamere dal vivo restano nella loro cornice; la
  finestra non si allarga più e con due telecamere si riempie tutta.
- **Configurazione:** quello che si salva da un dispositivo arriva anche
  sugli altri.
- **Auto:** tensione e temperatura della wallbox nella Ricarica, e i
  riquadri aprono lo storico.
- **Alexa:** l'elettrodomestico che ha finito si annuncia in una frase da
  ascoltare, con le unità dette per esteso.
- **Proxmox:** sul nodo la temperatura della CPU e il disco più caldo.
- **Clima:** un condizionatore spento o non disponibile non finisce più fra
  i termostati.
- **Solare termico:** via il vapore sopra il boiler e le gocce al rubinetto.
- **Sicurezza:** licenze, acquisti, gettoni, telecamere, console e accesso
  E.ON più stretti: ognuno vede e usa solo quello che è suo.

## 1.18.7.16

_App GdAHome e Home Assistant._

- **Salute:** le valvole dei termosifoni non compaiono più come persone. I
  loro sensori «Closing steps» e «Idle steps» contano i passi del motorino,
  non quelli di chi cammina.

## 1.18.7.15

_App GdAHome e Home Assistant._

- **Salute:** una sezione nuova, con le linguette «Il corpo» e Strava: passi
  con l'obiettivo, peso, pressione, battito, sonno, una scheda per persona, e
  le settimane di Strava. Con Premium l'app legge Salute di iPhone e Health
  Connect su Android (orologi compresi) e porta le misure a casa.
- **Temperature:** cambiando la stanza di una temperatura in modifica, i
  sensori si spostano davvero nella stanza scelta, col loro nome.
- **Plance:** nella pagina di GdAHome, «Apri» su una plancia appena creata
  non dà più «401: Unauthorized» nell'app di Home Assistant: apre la sua
  voce fra le Plance, nella stessa finestra.
- **Musica:** «Cerca e ascolta» sugli Echo (artista, brano, album, playlist),
  la scheda del lettore toccando il riquadro, la radio anche sul pannello a
  muro, e Subasio+ fra le radio pronte accanto a Subasio.
- **Robot:** i comandi si chiamano come si vuole.
- **Sicurezza:** i tasti dell'antifurto restano leggibili.
- **Premium:** nell'app il tasto «Gestisci abbonamento» porta alla pagina
  degli abbonamenti dell'App Store o di Google Play.
- **App:** su iPhone la plancia torna viva dopo che l'app è rimasta in
  tasca; l'avviso «aggiorna l'app» porta al negozio.
- **Navigatore:** notte più chiara, tachimetro e limite molto più grandi
  (anche su Android Auto e CarPlay), il limite anche senza navigazione,
  autovelox fissi, mobili e semafori con foto riconoscibili col limite
  accanto, avvisi con Voce, Beep, Schermo o Spento, la posizione dell'auto
  senza ritardo, e il traffico sopra il percorso nella vista immersiva.

## 1.18.7.14

_Solo Home Assistant: l'app sul telefono non cambia._

- **Loghi delle radio:** nell'elenco delle radio (Config › Musica › Radio,
  pagina Musica, Alexa › Musica) le radio il cui logo non si carica mostrano
  il 📻 invece di un quadratino bianco vuoto.
- **Aggiornamenti:** dopo un aggiornamento la console non segnala più per
  errore «file che non tornano».
- **«Aggiorna l'app»:** quando esce una nuova versione dell'app, i telefoni
  rimasti indietro ricevono una volta un avviso, con una notifica silenziosa
  che rispetta le ore di silenzio. Vale per le prossime versioni dell'app.

## 1.18.7.13

_Solo Home Assistant: l'app sul telefono non cambia._

- **Radio italiane pronte:** nella pagina Musica il tasto «Radio italiane» apre
  venti radio già pronte (RTL 102.5, Radio Deejay, RDS, Radio 105, m2o, Rai…),
  ognuna col suo bollino, senza sceglierle prima nel Config. Sugli Echo
  partono per nome; sugli altri lettori con Radio Browser.
- **Radio e Alexa:** nel riquadro Radio compaiono solo gli Echo scelti in
  Alexa › Musica; senza una scelta, tutti.
- **Rifiuti:** dall'ora scelta nel Config (di serie le 14) la tessera, la
  finestra e la pagina dicono il ritiro di domani, cioè cosa mettere fuori
  stasera.
- **Luci, clima e prese:** nella finestra le righe non cambiano più posto
  mentre si accende o si spegne; l'ordine si rifà alla riapertura.
- **Elettrodomestici:** un tocco su un apparecchio nella finestra della Home
  apre direttamente la sua scheda.
- **Plancia a muro:** nella pagina Ingresso il citofono compare solo con una
  telecamera o un tasto per aprire, e si può togliere con «Mostra il citofono».
- **Dispositivi non connessi:** l'avviso arriva solo dopo cinque minuti di
  silenzio, non per un riavvio o un riaggancio.

## 1.18.7.12

_Solo Home Assistant: l'app sul telefono non cambia._

- **Plancia a muro:** un tablet a muro entrato con un utente che vede il
  pannello ma non la plancia principale (riservata ad altri) restava coi
  posti vuoti. Adesso gli arriva tutto quello che il pannello prende dalla
  principale — stanze, luci, clima, tapparelle, scene, antifurto — e la
  principale resta chiusa: non ne riceve la configurazione.
- **Antifurto sul pannello a muro:** anche i tasti su misura col codice. Il
  codice non arriva al tablet: quello scritto sul tastierino lo controlla il
  ponte, che risponde solo giusto o sbagliato. Cinque codici sbagliati in un
  minuto e per quel minuto il tastierino non apre.

## 1.18.7.11

_Solo Home Assistant: l'app sul telefono non cambia._

- **Alexa › 🎵 Musica:** con «Radio (TuneIn)» le radio si scelgono da un
  elenco, col loro logo, invece di scriverle a mano; scrivendo l'elenco si
  restringe. Di serie non è scelto nessun Echo, e sotto c'è scritto su quali
  suonerà: prima partivano anche gli Echo delle notifiche.
- **Pagina Musica:** le radio tenute fra i preferiti di Alexa compaiono anche
  nel riquadro 📻 Radio, per cambiarle con un tocco.
- **Prese:** nella finestra del widget le prese accese si colorano di giallo,
  come le luci accese.
- **Automazioni:** «spegni tutte le luci» spegne tutte le luci, non le prime
  dieci; un'azione ne porta fino a sessanta.

## 1.18.7.10

_Solo Home Assistant: l'app sul telefono non cambia._

- **📻 Radio nella pagina Musica:** in cima alla pagina compaiono le radio
  preferite, con il loro logo. Si sceglie dove suonarle — un lettore di casa
  o un Echo — e si tocca la radio; quella che sta suonando dice «In onda», e
  «Ferma» la spegne. Compare quando la Musica ha dei lettori configurati.
- **Config › Casa › 📻 Radio:** le radio si scelgono fra quelle
  dell'integrazione Radio Browser di Home Assistant («Vicino a te» o «Più
  ascoltate», con il filtro per nome). Una radio che non c'è si aggiunge per
  nome, e la sentono gli Echo. Senza Radio Browser la scheda dice come
  aggiungerla.
- **Con Alexa:** sugli Echo la radio la cerca TuneIn, e le preferite
  compaiono anche in Config › Alexa › 🎵 Musica, a un tocco.

## 1.18.7.9

_Solo Home Assistant: l'app sul telefono non cambia._

- **Messaggio, una card nuova in Home:** si scrive una frase, o si tocca una
  di quelle pronte («🍝 A tavola!», «🚗 Sto arrivando»…), e la si manda agli
  Echo di casa, ai telefoni di famiglia con l'app GdAHome, o a tutti e due.
  Gli Echo la dicono subito con il nome di chi scrive; sui telefoni arriva
  come notifica, a tutti o solo a chi si sceglie, e chi scrive non la
  riceve. La card compare da sola quando c'è un Echo o qualcuno con l'app.
- Il messaggio lo manda l'add-on, e solo per chi è entrato: gli Echo devono
  essere Echo veri, le persone utenti di casa, al più sei messaggi al minuto.
  Del messaggio nell'add-on non resta niente.
- **Alexa › 🎵 Musica,** una scheda nuova nel Config: la musica che suona in
  casa (Sonos, TV, Spotify…) passa sugli Echo scelti con un tocco, e il
  lettore di prima va in pausa; oppure si sceglie cosa ascoltare da Amazon
  Music, Spotify, Apple Music, Deezer o la radio (TuneIn), con i preferiti a
  un tocco. Sotto, quello che suona sugli Echo, con pausa, avanti e stop.

## 1.18.7.8

_Solo Home Assistant: l'app sul telefono non cambia._

- **Sport:** all'apertura della plancia la pagina non dice più «I risultati
  adesso non arrivano» quando la connessione con la casa non è ancora pronta
  o una risposta tarda una volta: riprova da sola dopo pochi secondi, e lo
  dice solo se non arriva niente due volte di fila.
- **Sport nella barra:** la voce sta sempre al posto scelto nell'ordine della
  barra, invece di comparire una volta in testa e una volta in fondo.
- Dalla plancia di Home Assistant senza l'add-on, la pagina Sport dice che i
  risultati arrivano dall'add-on GdAHome.

## 1.18.7.7

_Solo Home Assistant: l'app sul telefono non cambia._

- **Alexa:** una sezione nuova nel Config, «🔊 Alexa». Nella scheda
  «Notifiche» si sceglie se le notifiche le dicono anche gli Echo di casa,
  quali Echo, quali notifiche (di serie solo le urgenti), il silenzio di notte
  (le urgenti si dicono lo stesso) e se con l'annuncio o solo la voce, col
  tasto per provarlo. Serve l'integrazione Alexa Media Player in Home
  Assistant.
- **Avvisi personalizzati:** nella scheda «Avvisi personalizzati» si scrivono
  frasi che gli Echo dicono a un orario, nei giorni scelti, o quando una cosa
  di casa resta com'è scritto per un po' («il garage è aperto da 10
  minuti»). Le modifica e le prova solo chi amministra la casa.

## 1.18.7.6

_Solo Home Assistant: l'app sul telefono non cambia._

- **Intestazione fissa:** accesa, non scende più sotto la riga dell'orario e
  non la copre: resta dov'è, con la sua card, e mentre si scorre sta ferma
  sotto l'orologio. Sul telefono scendeva di un'intera fascia, nell'app come
  in Home Assistant.

## 1.18.7.5

_Solo Home Assistant: l'app sul telefono non cambia._

- **Telecamere:** una telecamera aperta, anche a schermo intero, non si ferma
  più al primo sensore che cambia in casa. La bloccava la pagina «Colpo
  d'occhio», che si ridisegnava anche da spenta. Vale anche dentro l'app, che
  la plancia la prende dall'add-on.

## 1.18.7.4

_Solo Home Assistant: l'app sul telefono non cambia._

- **Premium ridato, subito:** a ogni collegamento dell'app la casa richiede la
  sua licenza, invece di aspettare il giro delle sei ore. Fuori casa, un
  telefono che bussa a una casa senza Premium le fa ricontrollare la licenza e
  aspetta qualche secondo la risposta: se il Premium è tornato, entra al primo
  colpo.

## 1.18.7.3

_Solo Home Assistant: l'app sul telefono non cambia._

- **Sport, l'hockey:** nella configurazione c'è «Squadra di hockey». Della
  squadra NHL scelta si vedono la prossima partita col conto alla rovescia, il
  risultato dal vivo col periodo, le ultime cinque (con supplementari e rigori)
  e la classifica della sua conference. Le leghe italiane non ci sono: non
  hanno una fonte pubblica con i dati.

## 1.18.7.2

_Solo Home Assistant: l'app sul telefono non cambia._

- **Licenze tolte, subito:** quando una licenza viene tolta, la casa torna
  GdAHome Base entro un minuto, anche in casa, e da fuori i telefoni escono
  subito. Prima poteva valere fino a otto giorni.
- **Abbonamenti disdetti o rimborsati:** finiscono alla fine del periodo
  pagato, o al rimborso, senza i tre giorni in più. Chi ha il rinnovo
  automatico acceso tiene i tre giorni, il tempo che il rinnovo arrivi.
- **Sport:** se i risultati non arrivano, il registro dell'add-on dice quale
  cosa seguita non risponde e perché, e se la plancia si è chiusa prima
  della risposta.
- **Registro:** quando la plancia si chiude il registro dice se l'ha chiusa
  la pagina o Home Assistant, e dopo quanto.

## 1.18.7.1

_Solo Home Assistant: l'app sul telefono non cambia._

- **Sport, «i risultati adesso non arrivano»:** se una fonte rispondeva
  lenta, la pagina restava vuota anche per le cose seguite che erano pronte.
  Ora ogni cosa seguita ha al massimo quindici secondi: chi non ce la fa
  mostra l'ultimo risultato buono, e gli altri arrivano lo stesso.

## 1.18.7

- **Navigatore, ricerca delle aziende:** l'app ha di nuovo la ricerca di HERE,
  che conosce le aziende senza un negozio; nella 1.18.6 era rimasta fuori.

## 1.18.6

- **Sport dal vivo:** quando una sessione di Formula 1 o di MotoGP è in
  corso, la pagina mostra la scheda «In diretta» con l'ordine dei piloti e il
  giro (per la MotoGP anche i distacchi e chi è ai box), il tuo pilota
  evidenziato e «Tutto l'ordine» per vederli tutti. Nell'elenco delle sessioni
  quella in corso dice «In diretta», e la tessera della Home dice chi è in
  testa. Durante la diretta si aggiorna ogni mezzo minuto.
- **Navigatore, ricerca:** un'azienda cercata con la forma della società in
  mezzo («… spa napoli») ora si trova.

## 1.18.5

- **Navigatore, ricerca:** trova anche le aziende che non hanno un negozio,
  grazie alla ricerca di HERE accanto a TomTom e OpenStreetMap. OpenStreetMap torna a rispondere (da tempo restava muto), i
  risultati della città scritta vengono prima e quelli dall'altra parte del
  mondo non compaiono più. Le categorie sono in italiano.
- **Automazioni, con tante automazioni:** l'elenco si apre in pochi istanti
  anche con un centinaio di automazioni; prima poteva non arrivare mai.
- **Auto, ricariche a casa:** si apre sull'ultima ricarica (quando, quanta
  energia, quanto sole, quanto è costata, ora per ora), poi la settimana, il
  mese e il periodo.
- **Colpo d'occhio:** il ☰ in alto apre il menu laterale di Home Assistant o
  dell'app, come nella plancia a muro, e il meteo ha la stessa card della
  plancia principale, coi giorni che vengono.
- **Sport, i dati che non si aggiornavano:** se una fonte (ESPN, Formula 1,
  MotoGP) non si raggiungeva per un momento, la pagina perdeva i risultati e
  restava su «non risponde» per un quarto d'ora. Ora resta quello che si
  sapeva e si riprova dopo un minuto.
- **Sport, Formula 1:** il simbolo di ogni scuderia accanto ai piloti e ai
  costruttori; una sessione appena finita dice che i risultati arrivano poco
  dopo, invece di restare vuota.
- **Sport, la grafica:** la pagina e i popup sono a colori, coi colori della
  squadra che segui (rosso per la Formula 1 e la MotoGP), e le linguette
  Statistiche e Formazioni si distinguono.
- **Installazione e aggiornamenti:** la percentuale avanza davvero. Home
  Assistant scarica l'add-on già pronto invece di costruirlo in casa, che
  restava a 0% fino alla fine.

## 1.18.4

- **Colpo d'occhio, plancia nuova (Premium):** una pagina sola col meteo e i
  riquadri grandi, e ogni riquadro apre i suoi dati in un popup: il flusso del
  fotovoltaico (adesso, oggi, il mese), le telecamere dal vivo, i tasti grandi
  dell'antifurto, e il cancello che si apre con un tocco. Si crea dalla scheda
  «Le tue plance» dell'add-on, partendo da quello che sa già la plancia
  principale o da zero, e si configura dal tasto 🔧 della pagina.
- **MiniPC, server Proxmox:** il nodo con CPU, memoria, dischi e gli
  aggiornamenti da fare, e sotto le sue macchine virtuali e i container.
- **Sport:** le coppe europee della squadra che segui, e toccando una partita
  o una sessione se ne vedono i dettagli. La pagina è stata ridisegnata.
- **Navigatore:** la ricerca trova anche le aziende, e cercando «pub», «bar»,
  «farmacia» o altre categorie mostra tutti quelli dei dintorni, dal più
  vicino.
- **Auto, carica fino a:** la barra dice soltanto fin dove si carica e non si
  trascina più: scorrendo la pagina col dito l'obiettivo cambiava per sbaglio.
  Si sceglie coi tasti dal 60% al 100%, e sotto il 60% dal menu «Meno…».
- **Finestre, sensore di apertura:** «Mettilo nella plancia» mette un sensore
  di apertura nella casella del contatto, non in quella della tapparella. Una
  riga già scritta così si vede come finestra senza comandi (aperta o chiusa),
  non più «Sconosciuta» con Apri, Stop e Chiudi.
- **Zigbee, togliere un dispositivo:** «Toglilo d'imperio» lo blocca fuori
  dalla rete, così al risveglio non rientra da solo. Quando riapri la rete per
  abbinare, il blocco si toglie da sé. Per i dispositivi a batteria l'app dice
  di svegliarli col loro tasto prima di toglierli.
- **Zigbee, rinominare:** il nome nuovo va anche negli identificativi delle
  entità in Home Assistant (con Zigbee2MQTT). Se il dispositivo è già nella
  plancia, aggiorna la sua riga con l'entità nuova.

## 1.18.3

- **Sport, sezione nuova:** le squadre di calcio che segui (Serie A, coppe
  europee e altri campionati), la Formula 1 e la MotoGP: partite dal vivo,
  risultati, classifica, prossima gara e pilota del cuore. Si sceglie cosa
  seguire nel Config («⚽ Sport»), e in Home c'è la tessera con la finestra.
  I dati passano dal ponte e li vede solo chi è entrato.
- **Dispositivi non connessi:** non compaiono più dispositivi che funzionano.
  Quando la plancia non ha ancora l'elenco dei dispositivi di Home Assistant,
  l'avviso guarda solo le entità della plancia. Nella scheda del Config le
  altre entità ferme della casa si vedono a parte («Altre entità ferme»): si
  cercano e si tolgono col cestino.
- **Integrazioni:** nella ricerca le lettere restano in ordine e la pagina non
  lampeggia.
- **GdANav, vista immersiva:** accanto a 2D e 3D, sul telefono, su Android Auto
  e su CarPlay. Le strade sono larghe quanto sono, le corsie compaiono sulla
  strada prima della manovra, gli edifici stanno sopra il percorso.
- **GdANav, viaggi pianificati in auto:** si rileggono quando l'auto si accende
  e si riprova da soli se la casa non risponde, su Android Auto e su CarPlay.
- **GdANav, ricerca:** TomTom e OpenStreetMap insieme, e prima il locale che si
  chiama come si è scritto.

## 1.18.2

- **Solo per chi amministra:** Dispositivi (con le Integrazioni), Aiutanti e
  Automazioni (col Pianificatore) nel menu dell'app li vede solo chi
  amministra Home Assistant. Agli altri le voci non compaiono.
- **Integrazioni, chi non risponde:** una TV spenta o una presa fuori rete
  si legge «non risponde» (non più «in avvio») e resta nella scheda della
  sua integrazione, con un'allerta sul logo. In «Da guardare» restano gli
  errori veri e le riparazioni.
- **I loghi delle integrazioni personali** (GdAAuto, GdANav…) li dà Home
  Assistant stessa, dalla 2026.3; per le altre si va al catalogo dei marchi.
  Un servizio senza dispositivi (Forecast.Solar…) mostra le sue entità.
- **Frigorifero:** la temperatura ambiente che alcuni frigoriferi misurano
  non fa più partire l'avviso «frigo caldo».
- **Riepilogo dei consumi:** il costo usa il prezzo del kWh scelto nella
  sezione Energia (anche un'entità che lo legge online, anche in €/MWh o in
  centesimi). Senza un prezzo il costo non si scrive, invece di «0,00 €».
- **Flusso Energia:** niente più linee che non arrivano a nessun cerchio.
- **Telecamera aperta dalla notifica:** la stessa intestazione delle altre
  notifiche, con la freccia bianca per tornare indietro.

## 1.18.1

- **Integrazioni, più chiare:** ogni integrazione ha la sua scheda col
  logo, il nome e quanti dispositivi ha; aprendola si vedono i suoi
  dispositivi. «Gestisci» elenca le voci (Shelly ne ha una per apparecchio):
  si ricaricano tutte insieme o una per una, e se ne aggiunge un'altra.
- **I loghi delle integrazioni** li prende il ponte dai marchi di Home
  Assistant, solo per chi amministra, dall'app e con Premium: il telefono
  non va a chiederli in giro.

## 1.18.0

- **Dispositivi, rifatti (Premium):** dal menu dell'app si apre una pagina
  con due linguette. «Dispositivi» mostra quelli veri di Home Assistant,
  stanza per stanza o per integrazione, con l'interruttore o il valore e il
  foglio con tutte le entità. «Integrazioni» le elenca con lo stato: si
  ricaricano dall'elenco o dal foglio, si aprono le opzioni, si disattivano
  e si eliminano (con la conferma); in cima quelle trovate in rete e quelle
  da riparare, e «＋ Aggiungi» cerca fra tutte e apre la procedura guidata
  di Home Assistant.
- **Aiutanti (Premium):** tutti quelli di Home Assistant, col valore di
  adesso che si cambia con un tocco. Si creano, si modificano e si
  eliminano; i calcolati (gruppo, soglia, template, contatore di consumi…)
  con la procedura guidata.
- **Pianificatore nelle Automazioni (Premium):** routine a orari — giorni,
  periodo «dal… al…» anche a cavallo di capodanno, e a ogni orario le sue
  azioni — e calendari a fasce acceso/spento disegnati sulle barre. Sono
  automazioni vere di Home Assistant.
- Dispositivi, integrazioni e aiutanti li gestisce solo chi amministra Home
  Assistant, e solo dall'app.
- **Mini video del movimento:** comincia subito, si tengono quindici
  secondi, si apre toccando la notifica anche con l'app chiusa e anche per
  le telecamere 4K; quando un video non c'è, il registro dice perché.
- **GdANav, pianificatore:** si parte da dove sta l'auto, e la partenza si
  può cambiare.
- **Home:** la pillola «Caldaia accesa» si può spegnere.

## 1.17.1

- **Auto, dove sta:** fuori casa la pagina Auto dice l'indirizzo («Via Roma
  12, Milano»), non «Fuori casa» e non le coordinate; toccandolo si apre la
  mappa. La via la chiede il ponte a OpenStreetMap: esce solo il punto
  arrotondato, e le risposte restano in casa per una settimana.
- **Mini video del movimento:** aprendo la notifica dalla schermata bloccata
  il video arriva (prima diceva «non c'è più» perché l'app non aspettava la
  casa). «Non c'è» lo dice solo la casa, col motivo; se la casa non risponde
  c'è «Riprova il video».
- **Dispositivi non connessi:** ci sono tutti i dispositivi di Home
  Assistant, non solo quelli della plancia; ogni riga dice il tipo, la marca
  e il modello; una casella cerca fra tutti, anche fra quelli tolti
  dall'avviso.
- **Server, altri nodi (#302):** nel browser il nome del nodo e «Acceso»
  uscivano dalla scheda come una pastiglia gonfia; adesso sono una riga
  dentro la scheda, e un nome lungo si accorcia invece di uscire.
- **Finestra Sicurezza (#303):** con i tasti su misura la finestra si
  trascinava di lato col dito; sotto il nome del tasto non c'è più il nome
  dello script, e niente esce dalla finestra.

## 1.17.0

- **Telecamere, mini video del movimento:** 5 secondi prima e 5 dopo, per
  tutte le telecamere. Si accende nell'app, nella notifica «Movimento» (riga
  «Video», spenta di serie, Premium); toccando «Guarda» parte il video. Il
  video resta nella casa, chiuso con una chiave che ha solo la notifica, e
  si cancella dopo tre giorni.
- **Sicurezza:** un telefono abbinato prima che i telefoni si intestassero
  a un utente non amministra più, non vede telecamere né plance riservate.
  Per tornare come prima basta riabbinarlo con un codice fatto da chi
  amministra. Le telecamere riservate restano chiuse anche se le plance non
  si leggono.
- **Clima:** un condizionatore spento non compare più nella linguetta
  «Termostato».
- **Navbar e testata:** su Android dentro Home Assistant niente striscia
  vuota sotto la barra, niente sotto l'orologio; il tasto dell'assistente sta
  nella barra e non copre le card; ora e data più grandi, meteo largo come i
  widget.
- **A muro:** le select si aprono con la loro tendina, le azioni partono; la
  card del clima a scelta, «come il muro» o «come la plancia».
- **Fornitori:** si torna indietro dopo averne scelto uno; c'è Octopus Energy.
- **App, iPhone:** «Guarda» sulla notifica del movimento mostra prima la foto
  del momento.

## 1.16.12

- **Clima, termostati:** un termostato in «auto» o «heat» che non sta
  scaldando (per esempio un Netatmo in antigelo) non conta più come «unità
  accesa»: niente pastiglia, e nella tessera Clima è «In pausa».
- **Clima, spegnere un Netatmo:** chi non ha lo spento si spegne in antigelo
  e si riaccende sul programma, come fa la sua app. Prima Netatmo rispondeva
  «Bad request».

## 1.16.11

- **Energia, fornitori di energia:** nelle impostazioni dell'Energia si
  collegano E.ON Energia (email e password, poi il codice SMS) ed ENGIE
  (accesso dal sito di ENGIE, nel browser). Lo fa GdAHome in casa, solo chi
  amministra: la password non si salva, restano i gettoni d'accesso del
  fornitore. Bollette da pagare, ultima bolletta, totale dell'anno, potenza
  impegnata, scadenza dell'offerta (e per E.ON il consumo del giorno)
  diventano sensori di Home Assistant.
- **Energia, linguetta Bollette:** i dati veri del fornitore — quanto resta
  da pagare, l'ultima bolletta, lo stato del pagamento, la scadenza
  dell'offerta — letti dai sensori, anche da quelli delle integrazioni
  installate a parte.
- **Notifiche del clima:** un termostato in «riscaldamento» che non sta
  scaldando non conta più come clima acceso: niente più «finestra aperta col
  clima acceso» per una valvola ferma.
- **Pioggia:** l'avviso guarda solo le finestre vere, non i sensori che
  stanno sullo stesso dispositivo di un termostato.
- **Stufa:** spenta, la ventola non gira più nel disegno.
- **Temperatura:** le card con la foto di sfondo si leggono.
- **Aggiornamenti:** quando un aggiornamento chiede di riavviare Home
  Assistant, la plancia lo propone.

## 1.16.10

- **GdANav in marcia:** i dati dell'auto (batteria e autonomia) non restano
  più fermi a quelli della partenza. Uscendo di casa il collegamento cade e
  si rialza più volte: se ricadeva mentre si riabbonava ai sensori dell'auto,
  l'abbonamento si perdeva. Ora si rifà da solo. In Android Auto la batteria
  detta dall'auto porta l'ora in cui l'ha detta, e non sembra più fresca per
  sempre.
- **Auto, ricariche a casa:** «Dal sole» si legge anche da chi ha
  configurato il contatore totale della rete, come fa l'Energia; senza rete
  si conta dall'eccedenza del fotovoltaico. La spesa toglie la parte di sole.
- **Auto, Z Fold aperto e tablet:** la foto dell'auto si vede intera e la
  card sta nello schermo.

## 1.16.9

- **Energia:** i numeri nei cerchi dei carichi (Wallbox, stanze, Locale
  tecnico) hanno tutti la stessa misura, quella del più lungo; le icone
  restano come sono. Solo l'add-on: l'app resta la 1.16.8.

## 1.16.8

- **Auto, la card in alto:** la foto in copertina, pulita; marchio e modello
  in una riga loro sotto la foto (sul computer accanto), il modello scritto
  una volta sola anche quando contiene già la marca; sotto, in fila,
  autonomia, batteria e km all'obiettivo.
- **Energia:** i numeri dentro i cerchi non toccano più il bordo.
- **Notifica di prova del movimento:** usa la telecamera scelta, l'ora di
  adesso e porta la sua foto.
- **Navigatore:** segnaposto arancio e più grande; la freccia allo svincolo
  resta dentro la linea; in autostrada niente «Calcolo il percorso» e lo zoom
  segue la strada; all'arrivo «Sei arrivato» col riepilogo del viaggio e la
  bandiera a scacchi; il costo vero del viaggio in elettrico, con la ricarica
  di casa e le soste pagate per strada.

## 1.16.7

- **Auto, la pagina nuova:** in alto il garage con tutte le auto di casa, col
  loro logo e modello; sotto l'auto scelta, con l'autonomia in grande. Tre
  linguette: **Ricarica** (potenza, ora in cui è pronta, percentuale scelta
  libera col cursore, i tre modi di evcc — Spento, Intelligente, Fast — col
  «tieni sempre un minimo» a parte, e la ricarica di notte), **Viaggi** (km di
  ogni giorno, consumo, energia di oggi) e **Stato auto** (gomme, aperture,
  temperature e tutti gli altri dati). Tema chiaro e scuro.
- **Storico delle ricariche a casa:** 7 giorni, un mese qualunque o un periodo
  scelto, letti dallo storico di Home Assistant: energia, quanta dal sole,
  spesa con le fasce, e ogni ricarica con orari e costo.
- **Widget Meteo nella Home:** com'è adesso, le prossime ore e i prossimi
  giorni, senza aprire il radar.
- **Energia che si riprende da sola:** dopo che il telefono ha dormito,
  l'errore del Recorder non resta più sullo schermo; la plancia si ricollega.
- **Clima:** non arriva più la notifica «clima acceso» per un termostato
  acceso ma fermo.
- **Aggiornamenti:** il tasto «Installa» anche dal browser, nella finestra
  della pastiglia.
- **Automazioni:** «＋ Nuova» e «Modifica» anche dal browser.
- **Tessere col disegno:** scritte leggibili; le foto dei riquadri si vedono
  anche dopo il primo caricamento.
- **Animali:** la pappa anche per terrari e acquari.
- **Campanello:** quello scelto nel Citofono fa suonare il telefono, con la
  sua telecamera; il tocco su una notifica non si perde più.
- **Foto delle notifiche dalle telecamere 4K:** le rimpicciolisce la casa,
  così arrivano su iPhone e Android.
- **GdANav:** la casa ricorda l'ultima ricarica di ogni auto, per il costo
  dei viaggi.
- **Android 15:** schermo intero anche sui telefoni meno recenti.

## 1.16.6

- **L'assistente sul telefono:** dodici notifiche nuove, ognuna col tasto che
  fa la cosa: serratura rimasta aperta (chiudi a chiave), finestra aperta col
  clima acceso (spegni il clima), luci accese di notte dove non c'è nessuno,
  lavatrice o lavastoviglie quando c'è sole, auto da caricare col sole, rete
  che tira troppo (metti in pausa), rifiuti da mettere fuori, appuntamento
  fra mezz'ora, stanza troppo calda o fredda, aria da cambiare, dispositivi
  che non rispondono, aggiornamenti. «Va bene così» la zittisce per dodici ore.
- **Animali, la pappa:** per ogni animale si sceglie ogni quante ore mangia.
  La scheda dice da quanto e fra quanto, col tasto «Ha mangiato»; quando è
  l'ora arriva la notifica, e «Ha mangiato» si preme anche da lì.
- **La plancia ferma finché non si riapre l'app:** corretto. In 4G le
  risposte lente facevano smettere all'app di controllare il collegamento;
  adesso si accorge sempre di un collegamento morto e si ricollega da sola.
- **Notifica toccata:** si apre nell'app con una testata più compatta, la
  foto del momento del movimento e i tasti che non si tagliano più.
- **Foto del movimento:** arriva anche dalle telecamere 4K.
- **Auto:** la scheda è un cruscotto, con la percentuale dentro il cerchio.
- **Muro:** il citofono si chiude da solo dopo cinque minuti.
- **Navigatore:** nelle rotonde e agli svincoli la freccia segue la strada;
  in autostrada, con l'uscita lontana, la mappa si allarga.

## 1.16.5

- **L'app che torna dopo ore:** se il telefono si addormentava subito dopo
  essersi collegato, al rientro l'app credeva di essere ancora collegata a
  casa ma i comandi non arrivavano, finché non la si chiudeva e riapriva.
  Adesso si accorge del collegamento morto e si ricollega da sola.

## 1.16.4

- **Barra in basso sul telefono:** ogni nome di sezione si legge intero su
  una riga sola, mai a capo e mai coi puntini, e le voci hanno più spazio fra
  loro. Quelle che non ci stanno si raggiungono scorrendo col dito.

## 1.16.3

- **Immagini su tutti i riquadri:** foto o disegno su ogni riquadro, sul
  pannello a muro e nella plancia: Camino ON/OFF, sensori col loro valore,
  serrande, clima, luci, scene, pagine Energia, Musica, Meteo, Ingresso, flusso
  dell'Energia, irrigazione, piscina, auto, riquadri della Home. I comandi
  restano sopra l'immagine. Nel Config, «Immagini dei riquadri».
- **Meteo sul muro con la stazione:** la pagina Meteo del muro è impaginata
  come quella della plancia, con le misure della tua stazione e i loro grafici
  delle 24 ore.
- **Sezione Auto più chiara:** autonomia, stato e ricarica in alto, energia di
  oggi in una barra, ultimi 7 giorni, temperature, pneumatici sull'auto vista
  dall'alto, e «Altri dati» per il resto. Il tempo di ricarica si legge in ore
  e minuti.
- **Notifiche:**
  - non si perdono più quando il collegamento con il centralino cade per un
    momento, né su Android con l'app chiusa;
  - toccandole si apre la sezione giusta, o una pagina fatta bene al posto del
    riquadro dal basso;
  - movimento: «Quali» telecamere si salva, e «Guarda» apre la telecamera.
- **Barra in basso:** i nomi delle sezioni si leggono tutti, senza puntini.
- **Icone degli aggiornamenti** anche nell'app su iPhone.
- **Niente rimandi al Config** nelle sezioni: niente più inviti «Apri … nel
  Config».
- **Ultime rilevazioni (#279):** il foglio aperto dalla finestra di Varchi o
  Presenza non resta più invisibile bloccando la plancia.

## 1.16.2

- **Meteo sul pannello a muro:** nuova pagina «Meteo» in «Aggiungi una
  pagina»: adesso in grande, la prossima pioggia, percepita, umidità, vento e
  pressione, le prossime 12 ore e i prossimi 7 giorni. Usa il meteo già
  scelto per il muro; va bene sul tablet grande, su quello piccolo e in
  verticale.
- **Elettrodomestico finito:** ogni elettrodomestico ha la sua icona sulla
  scheda (lavastoviglie, lavatrice, asciugatrice e gli altri), e una presa
  a muro per quelli che non si riconoscono (disegno nuovo anche nella
  plancia).
- **Prova delle notifiche per tutte le voci:** «Prova: mandamela adesso» manda
  un esempio di ogni notifica, con le parole e i tasti di quella vera (i tasti
  di una prova non comandano niente).
- **Radar pioggia con Windy:** nella tendina del radar c'è «Windy», e si può
  anche incollare un collegamento di windy.com. La mappa di Windy si vede in
  un riquadro centrato su casa; a Windy arrivano solo il punto, lo zoom e lo
  strato, e il riquadro non può leggere né la plancia né Home Assistant.
- **Campanello sul pannello a muro:** quando suona, il pannello si sveglia e
  apre il citofono anche con un evento del citofono (`event.*`): prima la
  plancia scartava lo squillo. Vanno un evento, un sensore che si accende
  (`binary_sensor`), un button o un interruttore; l'editor lo dice e propone
  prima i campanelli.
- **«Apri la giornata»** apre la giornata anche dalla prova del riepilogo.
- **Quando partire:** il tasto «Apri il garage» della notifica apre davvero
  il garage.
- **Auto da GdAAuto:** scegliendo l'auto di GdAAuto da «Aggiungi da
  un'integrazione» si riempiono tutte le caselle, riconosciute dalla chiave e
  non dal nome: energia residua, capacità e consumo medio, clima, ricarica
  programmata, ultima ricarica, marcia, auto in sonno e il resto. Le stesse
  caselle si scelgono a mano nella scheda dell'auto, e si vedono nella
  pagina Auto e nella finestra dell'auto in Home.
- **Capacità e consumo veri:** con la capacità vuota vale quella che l'auto
  dice, e il consumo misurato dall'auto prende il posto della stima nei
  viaggi e nella giornata.
- **Auto da altre integrazioni:** l'autonomia di omologazione, a carburante
  o totale non è più l'autonomia; la batteria da 12 V non è più quella di
  trazione; potenza, tempo che manca, pulsanti e ricarica programmata non
  sono più lo stato della ricarica; il consumo dell'ultimo viaggio non è
  l'ultimo viaggio; la temperatura delle gomme non è la pressione; un limite
  in ampere non è il traguardo della carica.

## 1.16.1

- **Riquadri con l'immagine:** i Dispositivi della Home, le prese e i posti
  del pannello a muro possono avere un'immagine al posto dell'icona: una
  foto tua o un disegno scelto da un catalogo di 151 (cucina, bagno, clima,
  giardino, garage, feste e tanto altro), con la ricerca, lo zoom e il punto
  da inquadrare. Il nome resta leggibile sopra, e l'interruttore comanda come
  sempre. Le foto restano in casa, nell'add-on.
- **Ultime rilevazioni:** varchi, presenza e sicurezza aprono le ultime 24 ore
  col filo del tempo: chi si è aperto, quando e per quanto.
- **Automazioni:** i gruppi partono chiusi, con «Espandi tutto» e «Ritrai
  tutto»; nei riassunti ci sono i nomi dei dispositivi.
- **Tema scuro:** i Dispositivi accesi senza immagine ora si leggono, e il
  titolo della pagina Prese anche.
- **Correzioni:** i Dispositivi della Home compaiono subito anche su un
  telefono nuovo; la presa con l'immagine sul computer non prende più tutta
  la riga; gli orari delle ultime 24 ore non si sovrappongono; la potenza
  della wallbox non è più tagliata.
- **gdanav in auto:** la freccia segue l'auto in modo continuo, niente più
  «non risponde», e senza percorso la mappa è in 3D e più vicina.

## 1.16.0

- **La tua giornata (Premium):** il riepilogo della sera ha la scheda nuova
  col grafico del sole e «Apri la giornata», che apre nell'app il report
  completo: in breve, energia ora per ora, chi ha consumato di più, soldi e
  fasce, batteria di casa, clima per stanza, riscaldamento, solare termico,
  auto elettrica con ricarica e scarica, acqua e gas, la giornata in casa,
  confronti e domani. Ogni parte c'è solo se in casa c'è quello che serve.
- **Notifiche e Premium:** con GdAHome Base arrivano le notifiche semplici;
  elaborate, foto delle telecamere e riepilogo della sera sono Premium. Gli
  avvisi di sicurezza arrivano sempre, e in Base una volta al giorno
  «🔋 Batterie da cambiare».
- **Automazioni compatte:** una riga ciascuna, raggruppate per le categorie
  di Home Assistant (▾/▸), oppure per tipo o per stanza; i riassunti in
  parole («imposta Termostato soggiorno a 21°»), «＋ Nuova» nella barra.
- **Luminosità del pannello a muro (Premium):** vicino, a riposo e di notte;
  giorno e notte dal sole, dalla luce della stanza o dall'orario; si sveglia
  col sensore di presenza di casa o il sensore di prossimità del tablet.
- **Batteria Huawei LUNA2000:** riconosciuta da sola, e la scheda «Batteria di
  accumulo» dice che è facoltativa.
- **Notifiche da Home Assistant:** GdAHome trova le automazioni che mandano
  notifiche al telefono e, se le accendi, le manda uguali anche nell'app
  (Notifiche → «Da Home Assistant»). Partono tutte spente. Con Premium anche
  foto, tasti e invio agli altri telefoni.
- **Prove delle notifiche senza limite**, e non tolgono posto a quelle vere.
- **Menu dell'app:** Automazioni fra le Avanzate, e il bollino PREMIUM su
  tutte le voci Premium.
- **Il nome si scrive GdAHome:** così lo leggi nell'app, nella plancia, nelle
  notifiche e in Home Assistant. Non cambia niente da fare: la casa, gli
  abbinamenti e le impostazioni restano quelli di prima.

## 1.15.0

- **Automazioni (Premium):** quelle create dalla plancia sono automazioni vere
  di Home Assistant (le ritrovi in Impostazioni → Automazioni, col segno
  «gdahome») e le esegue lui. Nel config tutte quelle di casa, a gruppi, da
  modificare facili; le complesse con «Apri in Home Assistant». Nuova sezione
  «Automazioni» nella dashboard, prima di Config, per accenderle e spegnerle.
  Proposte «Suggerite per la tua casa ✨» calcolate in casa. Le vecchie
  automazioni della plancia si spostano in Home Assistant col tasto
  «Converti». In Home Assistant Premium si acquista solo dalle app sugli
  store (in arrivo).
- **Notifiche semplici o elaborate**, scelta nell'app per ogni telefono, e
  ogni notifica su misura (stile, dispositivi, soglia, suono, orari, subito o
  nel riepilogo). Le elaborate hanno la scheda col grafico; le foto delle
  telecamere passano cifrate e restano al più dieci minuti.
- **Elettrodomestico finito:** durata, kWh e costo, col sole, la batteria di
  casa e il prezzo della fascia.
- **Riepilogo della sera** col fotovoltaico: prodotto, usato in casa,
  risparmiato, record, consiglio per domani.
- **Blackout dagli UPS** (si trovano da soli), **movimento con la foto**, e
  **antifurto scattato** anche da un interruttore su misura, con «Spegni
  sirena» e «Disinserisci» dalla notifica.
- **Due impianti:** ogni elettrodomestico col suo impianto, soglie per
  contatore e avviso col nome dell'impianto; stanze raggruppate per piano.
- **Telefoni abbinati:** col modello e «di chi è»; le case doppie nell'app si
  fondono da sole e il Premium non sparisce più.
- **Pianifica i viaggi** nel navigatore dell'app; nell'app la linguetta
  GDANAV della plancia non c'è più.

## 1.14.6

- **Ricarica notturna (auto elettrica con evcc):** nella pagina Auto una carta
  nuova. Nella fascia scelta (di serie dalle 23:00 alle 05:00), se l'auto è
  collegata e la batteria è sotto la soglia scelta, evcc passa a **Fast**; si
  ferma al limite impostato in evcc o all'ora di fine, quello che arriva
  prima, e poi mette evcc su Spento (o come prima, o Intelligente). Lo fa
  l'add-on, anche con la plancia e l'app chiuse. Il prezzo lo prende da
  Impostazioni → Energia (la fascia della notte, se no la tariffa unica) e
  dice quanto si è caricato e speso. Nel popup dell'Auto: «🌙 Ricarica
  notturna · Fast fino all'80% o alle 05:00».
- **Pannello a muro, scene:** un'azione della plancia ha lo stesso disegno di
  una scena scelta come entità, invece di indovinarlo dal nome; chi ne vuole
  uno suo lo sceglie nel campo «Icona».

## 1.14.5

- **Pannello a muro, temperatura:** nel config «A muro» c'è «Il sensore sta:
  In casa / Fuori». Lo decidi tu: con «Fuori» il pannello scrive «12,6°
  fuori» e non ripete i gradi del meteo. La casella «All'aperto» delle stanze
  non decide più niente. La riga «Temperatura mostrata» non si schiaccia più.
- **Pannello a muro sul telefono:** tenendo premuta l'ora il config si apre e
  resta aperto (prima si richiudeva da solo alzando il dito).
- **Luci:** nella finestra delle luci il nome delle luci accese si legge
  anche col tema scuro.

## 1.14.4

- **Plance per chi non amministra:** si aprono di nuovo, la plancia di sempre
  e quelle a muro. Dal Supervisor 2026.10.2 Home Assistant rispondeva
  «403: Forbidden» agli utenti che non amministrano la casa. Chi vede quale
  plancia lo decide sempre GdAHome, alla voce «Le plance». La voce
  «Configura GdAHome» adesso compare anche nella loro barra, e apre solo la
  pagina che dice che è per gli amministratori.
- **Pianificatore:** la **cartina** si vede (prima restava vuota), e la
  ricerca trova anche il **numero civico**: «via Roma 12» porta al 12.
- **Pianificatore e auto elettrica:** con un'auto elettrica o ibrida nella
  pagina Auto c'è il riquadro **«L'auto»** — batteria, autonomia, carica di
  casa — e, se la carica non basta, le **soste di ricarica** lungo la strada:
  in elenco con gli orari, sulla cartina coi fulmini, e nell'ora a cui
  partire. Si sceglie con quanta carica si parte, la carica minima all'arrivo
  e la potenza delle colonnine. La strada non esce di casa.
- **Meteo:** una pagina nuova, da aggiungere nel config — com'è adesso, la
  propria stazione meteo, le previsioni e il radar.
- **Pannello a muro, due tasti:** un riquadro nuovo, **«Due tasti: ON e
  OFF»**, per chi accende e spegne con due entità separate: un nome solo e,
  al posto dell'interruttore, ON a sinistra e OFF a destra, ognuno con la sua
  entità. Con un'entità di stato dice «Accesa» o «Spenta»; senza, dopo il
  tocco, «✓ Inviato».
- **Pannello a muro, antifurto:** inserito si legge **«Inserito»**, o
  «Inserito notte», «Inserito casa», «Inserito» col nome del modo scritto a
  mano — non più «Fuori», che resta la parola del tasto.
- **Pannello a muro, temperatura:** il sensore di una stanza **all'aperto**
  si legge «fuori», non «in casa», e sul riposo non si ripetono i gradi del
  meteo. Senza sensore scelto, se la prima pagina è all'aperto, «in casa» è
  la prima stanza al chiuso con una sonda.

## 1.14.3

- **Pianificatore (pagina GdANav):** la ricerca trova strade e luoghi — se il
  primo servizio non risponde prova il secondo, e dice «nessun posto» o «il
  servizio non risponde» invece di restare vuota. Sotto la meta scelta c'è la
  **cartina** con la strada da casa.
- **Notifiche:** sull'iPhone niente più «GdAHome · nuova notifica» doppia dopo
  aver riabbinato il telefono; il **citofono di Ring** suona come gli altri
  campanelli. Togliendo una casa dall'app, la casa smette di mandare notifiche
  a quel telefono (serve anche l'app aggiornata).
- **Balconi, terrazzi e giardini:** nella stanza c'è la casella «All'aperto».
  Temperatura e umidità si vedono come sempre, ma l'assistente non propone di
  scaldare, rinfrescare o arieggiare, e la stanza non entra nella media della
  casa. Nella pagina Temperature sta in fondo, sotto «All'aperto».
- **Rete:** un sensore che dice `online` o `up` vale «Connesso»; con «Lo stato
  viene da → Scelgo io» si sceglie cosa guardare (lo stato o un attributo) e
  quali parole vogliono dire «in linea». Gli indirizzi IP nelle Altre letture
  si vedono interi.
- **Sezioni personalizzate:** la scheda mostra di nuovo lo stato, e sotto gli
  **attributi** che si scelgono nell'editor, ciascuno col suo nome.
- **Gestione termica sul tablet in piedi:** i comandi della stufa e i serbatoi
  del pellet non coprono più le altre letture.
- **Config › Stanze al telefono:** il nome della stanza non si spezza più a
  metà parola.

## 1.14.2

- **La testata della Home non sparisce più tornando da Luci e da Porte**
  (iPhone e iPad, a tutto schermo). A scorrere lì è la pagina stessa, e Luci e
  Porte non la rimettevano in cima: tornati sulla Home, menu, nome e
  ingranaggio restavano sotto l'orologio del telefono e si vedeva solo il
  meteo. Adesso Luci e Porte ripartono dall'alto come le altre schede, e
  tornando sulla Home — da qualunque strada — la Home riparte dall'alto e la
  prima fila si ridisegna da capo.
- **Play Store:** la versione arriva sulla pista anche quando Google vuole che
  la revisione si mandi a mano, sia al controllo sia alla consegna (la 1.14.1
  si era fermata al controllo).

## 1.14.1

**Deezer nella Musica.** «Scegli cosa suonare» apre i **Preferiti di Sonos**
— le playlist, gli album e le radio di Deezer salvati nell'app di Sonos —
e la **Libreria e cartelle di casa**: prima con Sonos quelle due cartelle
non comparivano. Le voci che vengono da Deezer hanno il loro segno. Con
**Music Assistant** (e Deezer fra i suoi fornitori) c'è anche il campo per
**cercare** brani, artisti e playlist. Sul **pannello a muro**, nella
pagina Musica, il tasto «Scegli» apre la stessa finestra.

E le novità della 1.14.0, che sul Play Store non era arrivata: il negozio,
dopo una revisione respinta, vuole che la revisione si mandi a mano, e il
caricamento si fermava lì. Adesso la versione arriva sulla pista e il
registro dice di mandarla in revisione dal Play Console. Dentro c'è anche
il navigatore all'ultima versione.

## 1.14.0

**L'assistente capisce cosa c'è in casa.** Non propone più di spegnere la
luce dell'acquario, del terrario, le notturne, quelle del giardino o una
presa che deve restare accesa. Lo capisce dal nome, dalla stanza (area) di
Home Assistant, dalla marca del dispositivo, dalle automazioni a orario e
dalle abitudini delle ultime due settimane; e impara dalle risposte.

- **Notifiche più sensate.** Le luci con la casa vuota dicono quali restano
  accese e perché; «Spegni» spegne solo le altre, e c'è «Restano così». Una
  porta aperta di notte, con la gente in casa, si dice solo quando la casa
  dorme e se di solito è chiusa, col nome che si legge («Cucina: la porta è
  ancora aperta») e «Va bene stanotte».
- **Cosa c'è in casa.** In Config › Persone, l'elenco di quello che
  l'assistente ha capito, da correggere con un tocco: «Decide lui», «Resta
  così», «Avvisa». Nessuna domanda esce di casa.
- **iPhone:** una notifica sola, coi tasti sotto (Spegni, Più tardi, Restano
  così, Va bene così).
- **Casa di prova:** col codice entrano quanti telefoni servono, e non
  tolgono posto a quelli di casa.
- **Plancia a muro:** l'Energia legge rete e batteria col verso giusto, anche
  con due sensori (prelievo e immissione, carica e scarica), e si può
  invertire il segno; la batteria dice «In carica» o «In scarica». Le
  linguette delle pagine tengono il nome finché ci sta. Nell'Ingresso le
  finestre stanno nel riquadro dell'antifurto.
- **La scheda Runtime** del config dice la versione di GdAHome, sempre in
  pari.
- **Android Auto e CarPlay:** niente «fallo dal telefono»; il navigatore in
  auto resta Premium. Cerca e Casa anche fra i tasti di lato su CarPlay.
- **GdANav:** l'auto ibrida (anche e-Power), e dentro GdAHome niente
  abbinamento a Home Assistant col QR (la casa ce l'ha già).
- **Correzioni:** la testata della pagina GdANav non lampeggia più; la prima
  fila della testata su iPad torna dopo l'Energia; il riepilogo della sera
  conta i dispositivi e non le entità; un elettrodomestico finito si dice
  una volta.

## 1.13.0

**GdANav: il Pianificatore.** Tre modi di pianificare un viaggio: per un
giorno («arrivo entro le 9:00 a Caserta, domani»), ogni settimana («Casa –
Lavoro, dal lunedì al venerdì») e un giro a tappe con le soste. Si dice
dove e a che ora arrivare, e il navigatore dice a che ora partire, col
traffico. È Premium.

- **Dal telefono e da PC.** I viaggi stanno nella casa: si scrivono nel
  navigatore dell'app o nella nuova pagina **GdANav** della plancia, dal
  computer, e sono gli stessi. Ognuno vede solo i suoi: la casa li tiene per
  chi li ha scritti, e nel ponte da fuori non si vede nulla.
- **L'avviso quando partire.** Dieci minuti prima (o quanto si sceglie)
  arriva la notifica «Parti fra 10 minuti», anche nelle ore di silenzio; si
  spegne in Notifiche → Viaggi. Prima di partire il navigatore ricalcola la
  strada col traffico, così l'ora è giusta.
- **L'auto pronta.** Dalla pagina GdANav si può scegliere il clima dell'auto
  da accendere prima e il garage: nell'avviso c'è il tasto per aprirlo, e si
  apre solo se lo si preme.
- **In auto.** Su CarPlay e Android Auto i viaggi salvati sono in cima a
  «Dove andiamo?»: si tocca e si parte, con tutte le tappe.

**iPhone: le notifiche col testo vero.** Sull'iPhone le notifiche della casa
dicevano solo «GdAHome: nuova notifica», e il testo si leggeva toccandole.
Adesso un pezzo nuovo dell'app apre la notifica mentre arriva e mostra subito
cosa è successo. La notifica resta cifrata fino al telefono, come prima: al
pezzo nuovo l'app lascia solo la chiave che apre le notifiche, non quella
della casa.

## 1.12.3

**Navigatore: la Tangenziale di Napoli a 1,05 €, sempre.** Su certi percorsi
il chilometro della barriera stava sotto un'altra strada e il pedaggio
restava «~1,00 € stimato». Dentro Napoli un tratto a pagamento è la
Tangenziale: 1,05 €.

**Navigatore: le ultime ricerche anche in auto.** Su CarPlay e Android Auto,
aprendo «Cerca», prima di scrivere ci sono le ultime ricerche.

**Navigatore: niente ABRP.** In «La tua auto» non c'è più «Ho il consumo di
ABRP»: il consumo lo impara il navigatore guidando.

**Navigatore: con Android Auto la guida non compare sul telefono.** Con il
navigatore sullo schermo dell'auto la notifica della guida non c'è; con
un'altra app davanti resta per l'auto, e sul telefono sta in fondo, senza
icona e senza suono.

**Navigatore: un avviso spento sparisce anche dalla mappa.** Sul telefono e
in auto: scelto «Spento», l'avviso non si dice, non si mostra e non si vede
più sulla mappa.

**Assistente: le luci con i nomi della plancia.** «Quante luci sono accese?»
risponde con i nomi e le stanze scelti nella plancia, non con quelli dei
dispositivi («switch_0»); con tante luci le conta per stanza, e si può
spegnere una stanza sola. Le luci collegate a un interruttore contano anche
loro.

**Assistente: un suggerimento scartato torna dopo un'ora.** Con la ✕, o
segnato «Fatto», dopo un'ora la casa riguarda: se la cosa c'è ancora, lo
ridice.

**Assistente: le finestre sono quelle della plancia.** «La finestra in camera
è aperta?» guarda le porte e le finestre della sezione Varchi (e i contatti
scritti nelle Finestre), coi loro nomi, anche quando Home Assistant non dice
che sono finestre. In una stanza senza sensori lo dice per quella stanza.

**Assistente: il frigo non «ha finito».** Frigo, congelatore, clima, boiler e
simili si fermano e ripartono da soli: «ha finito» vale solo per le macchine
a ciclo, come lavatrice, lavastoviglie e forno.

## 1.12.2

**Android: il campanello senza lo schermo intero automatico.** Per ora, sui
telefoni Android, il campanello arriva come notifica urgente in cima, che
suona, con «Apri» e «Ignora»; toccata, apre la telecamera a tutto schermo.
Non accende più da solo lo schermo col telefono bloccato: per farlo Google
Play chiede una dichiarazione apposta, che arriverà in una prossima
versione. Tutto il resto è come nella 1.12.1.

**Notifiche: l'antifurto inserito e disinserito.** In Notifiche › Sicurezza
c'è «Antifurto inserito o disinserito»: una notifica a ogni cambio vero —
totale, notte, parziale (casa), vacanza, personalizzato, disinserito — con
chi l'ha cambiato, se l'antifurto lo dice.

**Assistente di casa: chi è in casa.** Conta in casa anche chi è in una zona
di Home Assistant che si chiama «Casa», e chi è sulla stessa rete Wi‑Fi di
qualcuno che è a casa; e con qualcuno di cui non si sa dove sia non dice
più «non c'è nessuno in casa».

**A muro: l'Energia con più misure.** Oltre a casa, solare, rete e batteria,
fino a 8 misure in più a scelta (una presa, la pompa di calore, l'auto in
carica, i kWh di oggi); la griglia si allarga da sola.

**CarPlay: col telefono bloccato la posizione va avanti.** Su CarPlay, con
l'iPhone bloccato, il segnaposto restava fermo e ripartiva solo alzando il
telefono: si muoveva al ritmo dello schermo del telefono, che bloccato è
spento. Adesso segue lo schermo dell'auto.

**App: mai più il logo DashboardModern all'avvio.** Al posto della schermata
di caricamento col vecchio logo c'è il marchio di GdAHome (dalla 1.12.1), e
anche il velo con cui parte la plancia, quando arriva direttamente da Home
Assistant, mostra il logo di GdAHome invece di quello di serie.

## 1.12.1

**App: all'avvio il marchio di GdAHome.** Il caricamento dell'app mostrava
per un attimo il vecchio logo «DASHBOARDMODERN»: adesso c'è quello di
GdAHome, con la rotella e «Caricamento…».

**Notifiche push nell'app.** Nel menu dell'app, sul telefono, c'è
«Notifiche»: antifurto, allagamento, fumo e gas, campanello (a tutto schermo,
con la telecamera e «Apri»), porte e garage aperti, elettrodomestico finito,
freezer, pioggia con finestre aperte, arrivi e uscite, i consigli
dell'Assistente di casa, un riepilogo serale, e notifiche tue su qualsiasi
entità. Ore di silenzio, con le urgenti che passano comunque. Le notifiche
partono cifrate dalla casa e si aprono solo sul telefono: Google, Apple e il
tramite non possono leggerle. Arrivano solo ai telefoni abbinati a un utente
attivo di Home Assistant; i telefoni abbinati prima vanno abbinati di nuovo.
Sull'iPhone, a telefono bloccato, si legge «GdAHome: nuova notifica» finché
non la apri.

**Chiedi alla casa capisce le domande.** «Fa freddo in camera?», «le luci
sono accese?», «chi c'è in casa?», «la lavatrice ha finito?», «quanto sto
consumando?», «domani piove?»: si capiscono in tanti modi di dirle. Le azioni
chiedono sempre conferma, i codici non si ripetono mai; quando non capisce
propone domande vicine e lascia la parola ad Assist.

**CarPlay e Android Auto su schermi piccoli.** Le indicazioni si accorciano
per stare nello schermo, i riquadri si stringono, e le icone di rotonde,
inversioni e curve strette sono disegnate apposta.

**Navigatore: gli avvisi uno per uno.** Nel menu del navigatore, «Avvisi
in guida»: ogni avviso — autovelox, Tutor, polizia, incidenti, pericoli,
lavori, strade chiuse, traffico, ZTL, limite — si sceglie a voce, solo a
schermo o spento. Vale anche su CarPlay e Android Auto.

**Navigatore: autovelox e Tutor.** I Tutor si annunciano e, dentro il
tratto, il riquadro mostra la tua media («rallenta» se è sopra il limite);
all'uscita dice com'è andata. Gli autovelox si avvisano prima quando si va
forte, dicono «rallenta» se si è sopra il limite, e avvisano anche guidando
senza percorso. L'archivio è rifatto: in Italia 7.791 autovelox, 3.670 dei
quali sanno in che direzione guardano (meno avvisi per l'altra carreggiata).

**Navigatore: niente più scatti.** In guida l'auto e la mappa scorrono
insieme, invece di saltare a ogni lettura del GPS; anche sugli schermi
dell'auto.

**In auto, Premium resta Premium.** A volte Android Auto, aprendo i comandi
rapidi della casa, diceva «La casa in auto è compresa in GdAHome Premium» a
chi Premium l'aveva: all'apertura dell'app due scritture del permesso per
l'auto si sovrapponevano, e poteva restare quella sbagliata. Adesso si
scrive una volta sola, nell'ordine giusto.

## 1.12.0

**L'Assistente di casa.** Accanto alle persone, nella Home, la casa ti dice
la cosa più importante da fare adesso, con il tasto per farla: «Nessuno in
casa e la luce della cucina è accesa da 2 ore» → Spegni; «Tra un'ora piove e
la finestra della camera è aperta»; «Il fotovoltaico basta fino alle 15» →
Avvia la lavastoviglie. Venticinque regole su sicurezza, sprechi, elettrodomestici,
meteo, persone e manutenzione; impara da quello che scarti, si aggiorna da
solo a ogni cambiamento e ogni minuto, anche sul tablet a muro. «Vedi tutti»
apre l'elenco per urgenza, con «Chiedi alla casa» (l'assistente di Home
Assistant). Si regola in Config › Persone.

**Il campanello sul tablet a muro, come un videocitofono.** Quando suona il
pannello si sveglia, suona (Din don, Classico o Ding, col volume) e mostra la
telecamera a tutto schermo come una chiamata, con Apri, Parla, Silenzia e
Chiudi; dopo, gli ultimi squilli con la foto. Nell'app, in modalità muro, lo
schermo resta acceso (di notte al minimo) e si riaccende quando suona.

**Solare termico animato.** Il liquido scorre nei tubi alla velocità del
ΔT, la pompa gira, il pannello scalda, la serpentina pulsa e il boiler fa
vapore quando consuma. Le animazioni dello stato restano anche con «riduci
movimento» del telefono o di Windows (prima era tutto fermo). Con la pompa
spenta si legge «Impianto spento», e la valvola di sicurezza sta sul fianco
del boiler.

**Elettrodomestici: niente più «mini cicli».** Un lavaggio con le pause resta
un ciclo solo, sulla card e nel contatore. Nel config un avviso propone i
valori consigliati per lavatrice, lavastoviglie e asciugatrice.

**MiniPC: le altre letture delle macchine di rete** (latenza, uptime,
pacchetti persi, ultima volta visto) sulla riga di ogni macchina.

**Telecamere nell'app: niente più riquadri neri.** Un'immagine già in
arrivo non viene più annullata a ogni cambiamento in casa; si aggiorna ogni
10 secondi. **Sicurezza più forte:** le telecamere arrivano solo a un utente
di Home Assistant attivo (telefono abbinato o sessione di Home Assistant), le
plance riservate restano riservate anche per le immagini, il ponte non
conserva né scrive nei registri nessuna immagine, e i link firmati durano al
massimo 10 minuti. I telefoni abbinati prima che l'abbinamento fosse legato
a un utente di Home Assistant vanno riabbinati una volta per vedere le
telecamere.

**App.** All'avvio un solo caricamento, senza il lampo «Non riesco ad
accendere la plancia»; su una plancia a muro «Configurazione» apre il config
del muro.

### Anche, da 1.11.15

**Navigatore: i pedaggi veri.** La Tangenziale di Napoli costa 1,05 € a
passaggio, non «~1,00 €»: le strade a prezzo fisso hanno il loro listino. Con
la chiave HERE (segreto `GDANAV_HERE_CHIAVE`) il pedaggio è quello vero,
casello per casello, anche sulle autostrade a km e all'estero; senza, resta
la stima.

**In auto, le impostazioni del navigatore e dell'auto dall'app.** Con Android
Auto acceso, toccando «Navigatore» si apre la pagina «Navigatore e auto»,
senza mappa: la tua auto, i comandi rapidi, il percorso, la ricarica, la
fonte dei dati. Quello che cambi lo vede subito l'auto.

**Navigatore: niente più ricalcoli improvvisi sulla strada giusta.** Le
posizioni che il GPS stesso dichiara imprecise, e quelle arrivate in ritardo
quando il GPS dell'auto e quello del telefono si danno il cambio, non fanno
più dire «Ricalcolo il percorso». Uscire davvero di strada ricalcola come
prima.

## 1.11.14

**Musica: i telecomandi e i sensori aggiunti nel config si vedono.** Le
«Altre letture» (per esempio un livello in dB) e i telecomandi in «Altri
comandi» e «Telecomando» ora compaiono nella schermata Musica, sul telefono e
sul pannello a muro. Un telecomando si accende e spegne, oppure manda il
comando scritto dopo i due punti (`remote.amplificatore:volume_up`).

**Pannello a muro come una regia, più completo.** Il Mixer accetta canali da
sensore (solo lettura) e da telecomando (▲ ▼ e muto); Telecamera e Comandi
accettano telecomandi con il loro comando.

**Pagina Ingresso del muro con tutte le partizioni dell'antifurto.** Ogni
partizione col suo stato, i suoi tasti e il codice dove serve; sotto,
«Finestre aperte: 2», le altre letture e gli altri comandi scelti nel config.

**Meteo in alto sul muro: l'icona resta attaccata alla temperatura,** anche
con la temperatura di casa.

**App: niente più casa da riabbinare dopo un aggiornamento dell'add-on.** Una
casa Premium che per un momento non risponde mostra «Riconnessione…» e l'app
riprova da sola, anche da fuori.

**Navigatore:**

- pedaggi stile Waze, con il prezzo stimato sulle strade, nel riepilogo e
  accanto ai km che restano (anche su Android Auto; su CarPlay accanto);
- senza auto elettrica configurata propone l'auto termica e ricalcola;
- batteria all'arrivo più vicina al vero (come ABRP), dati dell'auto riletti
  ogni minuto in guida e temperature riconosciute meglio.

## 1.11.13

**Solare termico ridisegnato.** Il disegno era troppo grande e non entrava
nella pagina. Adesso è compatto e su computer e tablet sta tutto in una
schermata. Ci sono il pannello in vetro col sole, l'accumulo con l'acqua
calda in alto e fredda in basso, e tubi in cui la luce scorre solo quando
la pompa gira. I comandi stanno in una fila di pillole dentro lo stesso
riquadro.

**Config del solare termico con gli stessi nomi della pagina.** Ogni cosa
che si vede sulla pagina ha il suo campo con lo stesso nome, nello stesso
ordine e con scritto che entità ci va. Boost, PdC e Ricircolo prima non si
potevano proprio scegliere. Le entità già messe restano dove sono.

**Flusso energia: niente più «—» sotto la Casa.** Una stanza o un
elettrodomestico con solo il sensore di potenza, un contatore senza
statistiche o un sensore non disponibile al riavvio lasciavano il trattino
nel giornaliero e nel mensile. Adesso i kWh si calcolano dalla storia di
Home Assistant, mentre si carica si vede «…», e l'ultimo valore del giorno
resta.

**Modo chiosco: i tre trattini riportano in Home Assistant anche nel
browser.** Su Chrome e Safari, a schermo largo, il ☰ col chiosco acceso non
faceva niente. Adesso apre la barra di Home Assistant.

## 1.11.12

**La plancia in Home Assistant non chiede più «ricarica questa pagina».**
Dopo un aggiornamento dell'add-on l'app di Home Assistant mostrava «Manca un
passaggio solo… ricarica questa pagina». Adesso la plancia si apre da una
pagina fissa dentro una scheda di Home Assistant, e un aggiornamento non
chiede niente. Se una volta serve davvero riavviare Home Assistant, lo
dicono la plancia, una notifica di Home Assistant e la Panoramica della
console.

**Pannello a muro come una regia.** Tre pagine nuove:

- **Mixer**: gruppi colorati di cursori verticali con il muto sotto ogni
  canale e il «Volume totale» in fondo (lettori multimediali e numeri di
  Home Assistant).
- **Telecamera**: immagine dal vivo, zoom, frecce, stop e preset.
- **Comandi**: avvio e spegnimento, la fila delle sale con avvio e stop, e
  «Ferma tutto».

E un'opzione nuova, «Menu di lato»: sul tablet in orizzontale le pagine
diventano grandi icone in colonna a sinistra.

**Tapparelle sul muro: i tasti ▲ ■ ▼ si vedono sempre**, anche sul pannello
piccolo, nelle pagine personali e in quelle delle stanze.

**Temperatura di casa al posto di quella del meteo.** Nel config «A muro»,
«Temperatura mostrata»: dal meteo o da un sensore in casa.

**CarPlay: scegliere una destinazione non riporta più alla pagina iniziale.**

## 1.11.11

**Clima: i termostati col caldo e col freddo hanno la loro linguetta.** I
termostati che tengono due temperature — una per scaldare e una per
raffrescare, come i Vimar Zigbee — mostravano solo la temperatura della
stanza, e − e + non facevano niente. Adesso stanno in una linguetta nuova,
«Termostato», accanto a Freddo e Caldo: ogni card mostra «Caldo» e «Freddo»
con i loro − e +, e Home Assistant riceve sempre le due temperature insieme.
Vale nella plancia, nel pannello a muro e nel Clima rapido. I termostati con
una temperatura sola restano dove erano.

**Pannello a muro: card tutte uguali, e niente scritte tagliate.**
Interruttori, sensori, cancelli, luci, tapparelle e stanze hanno la stessa
forma: icona e stato in alto, nome grande in basso. Sugli schermi piccoli e
nella griglia 3×3 le card si adattano allo spazio: le righe secondarie si
tolgono prima, il nome e lo stato non si tagliano più.

**Utente admin: il nome arriva su tutti i dispositivi.** Il nome scritto prima
della 1.11.10 restava solo nel computer dove lo si era scritto, e nell'app il
campo era vuoto. Apri una volta la plancia su quel computer: da lì il nome
vale ovunque. Salvare i Generali con il campo vuoto non toglie più il limite.

## 1.11.10

**La Configurazione è davvero di chi la amministra.** Il nome scritto in
«Utente admin» restava sul dispositivo dove lo si scriveva, e altrove la
Configurazione si apriva a tutti. Adesso il nome vale per tutta la casa: gli
altri non vedono la Configurazione, e l'add-on rifiuta i salvataggi, i
ripristini e il «Reset totale» di chiunque non sia quell'utente. Il nome va
scritto intero, come in Home Assistant. Dopo l'aggiornamento riapri una volta
la Configurazione sul dispositivo dove l'avevi scritto, o salvalo di nuovo.

**Una plancia cancellata non torna più.** Rifacendo una plancia con lo stesso
nome di una cancellata, il telefono le rimetteva dentro la configurazione di
quella vecchia — anche «a muro». Adesso ogni plancia nuova parte pulita.

**Da fuori casa, una licenza vecchia non chiude più fuori.** Un telefono o un
browser abbinato quando la casa era Base restava sulla pagina Premium anche
dopo che la casa era diventata Premium. Adesso ogni tanto chiede di nuovo la
licenza, ed entra.

## 1.11.9

**App su iPhone: niente più fasce bianche attorno alla plancia.** Con l'iPhone
in modo chiaro e la plancia scura, sotto l'orologio e sotto la barra in fondo
restavano due fasce chiare. Adesso hanno il colore del fondo della plancia:
la barra in basso si chiude sopra la barretta di casa, e in cima l'ora e la
batteria sono chiare sullo scuro. Nella Configurazione i testi non scorrono più sotto l'orologio.

**Pannello a muro: la batteria del tablet sul riposo.** In «A muro», sotto
«Altre impostazioni», si accende «Batteria del tablet»: sullo schermo di
riposo, accanto alla data, compaiono la carica e il fulmine quando è attaccato
alla corrente. Il valore lo dà il browser del tablet, oppure un sensore di
Home Assistant scelto a mano (per esempio quello dell'app del tablet).

**Pannello a muro: le persone col loro nome.** Le persone nascoste nella Home,
o messe nell'elenco col telefono invece che con la persona, sul pannello
prendevano il nome dell'account di Home Assistant invece di quello scritto
nella plancia. Adesso il nome è sempre quello della plancia, anche nel
configuratore del pannello.

## 1.11.8

**Elettrodomestici: il sensore totale non sparisce più.** All'avvio, se il
sensore totale di un elettrodomestico non si leggeva ancora, la plancia lo
toglieva dalla configurazione, e Giornaliera, Mensile e la tessera di oggi
restavano senza numero per sempre. Adesso un sensore che per un momento non
risponde resta dov'è, e un valore già letto resta finché ne arriva uno nuovo,
nello stesso giorno o nello stesso mese. Chi ha già la casella vuota la
ricollega una volta.

**Home su iPhone e iPad: il menu e l'ingranaggio non spariscono più.** Entrando
e uscendo da Luci o da Porte e cancelli, Safari poteva lasciare larga zero la
fila in alto con il menu, il nome della casa e il tasto per configurare. Adesso
quella fila ha una larghezza minima, e tornando alla Home si ricalcola.

**Sicurezza, tre rifiniture.** I tentativi di abbinamento si contano appena
cominciano, anche se ne arrivano tanti insieme dallo stesso indirizzo. L'app
ricorda casa per casa che la stretta di mano è già stata legata, anche dopo
averla chiusa. Nel centralino una casa rimasta in silenzio a lungo tiene la sua
identità, e quando torna rientra solo lei.

**Pannello a muro: cancelli, citofono e avvisi.**

- Un cancello o una porta del garage ha il suo riquadro: il suo disegno,
  «Aperto» o «Chiuso», e un tasto grande che apre, chiude o ferma.
- Sul pannello da 4 pollici il termostato ha il meno e il più sul riquadro.
- Pulsanti e interruttori in una pagina Personale hanno la stessa forma delle
  luci, e un titolo lungo si stringe invece di essere tagliato.
- Nella pagina Ingresso si sceglie il campanello: quando suona, il pannello si
  sveglia e apre da solo il citofono con la telecamera e i tasti per aprire.
- Un avviso che si accende o l'antifurto che suona prendono tutto lo schermo
  finché qualcuno tocca «Ho visto». Si spegne in «Avvisi a tutto schermo».

**Batterie: il BMS che scrive la corrente al contrario.** Nella scheda della
batteria di accumulo c'è «Segno della corrente»: chi ha un BMS che in carica
la scrive negativa sceglie «Negativa in carica», e la pagina smette di dire
«In scarica» mentre la batteria si carica.

**Energia: gli anelli dei carichi si riempiono.** Sotto la Casa l'anello dei
carichi con l'icona di una stanza o di un elettrodomestico restava vuoto: ora
si riempie quanto pesa il suo numero, come quello degli altri cerchi.

**Pannello a muro: il clima in una pagina Personale funziona come nella
pagina Clima.** Fuori dalla pagina Clima mancava la linguetta Caldo/Freddo, e
il comando rapido ripiegava sul freddo: un termostato si accendeva a
raffrescare, e su un riscaldamento o un boiler che il freddo non ce l'hanno il
tasto non accendeva niente. Adesso la parte la dice l'unità stessa: chi sa
solo scaldare scalda, chi fa tutt'e due segue quello che sta facendo, e da
spento la stagione. Un comando rapido con un modo che l'unità non ha ripiega
su uno che ha.

## 1.11.7

**Energia: cerchi nuovi, flussi che si vedono.** I cerchi del flusso hanno la
stessa carta, lo stesso bordo e la stessa ombra delle tessere della plancia, e
intorno a ognuno gira un anello che si riempie quanto pesa il suo numero: la
batteria quanto è carica, gli altri rispetto al più grosso della scena. Sulle
linee corre una scia di luce sopra la sua strada in tinta tenue. I cerchi
sotto la Casa sono più grandi, con nomi e numeri che si leggono, e sul
telefono si prendono tutta la larghezza; con otto carichi stanno su due file
da quattro invece di rimpicciolirsi.

**Sicurezza: le viste da amministratore restano agli amministratori.** Anche
lette con una semplice richiesta, le pagine di Z-Wave, del cloud e di Insteon
non si aprono da chi non amministra la casa.

## 1.11.6

**Sicurezza: le plance riservate restano riservate.** La configurazione di
una plancia riservata a qualcuno non si legge più chiedendola per nome, e una
telecamera messa solo in una plancia riservata non si apre dai telefoni di chi
quella plancia non la vede. Chi amministra, e le telecamere che stanno anche
in una plancia di tutti, restano come prima.

**Sicurezza: chi non c'è più non entra.** Il telefono di un utente tolto o
disattivato in Home Assistant non entra, e se era collegato esce entro un
minuto. Un amministratore tolto smette di esserlo anche sui collegamenti già
aperti. Un telefono staccato mentre entra non passa, e il segno di un telefono
vale solo sul collegamento fatto con la sua chiave.

**Sicurezza: la stretta di mano firma anche quello che dice in chiaro.** Con
l'app nuova, chi sta in mezzo non può cambiare le opzioni del collegamento
senza romperlo. App e add-on di prima continuano a parlarsi come sempre.

**Abbinamento: chi sbaglia il codice non blocca gli altri.**

**Segnalazioni: foto e video senza posizione.** L'avviso che foto e video
saranno pubblici sta accanto ai bottoni, la prima volta si conferma, e la
posizione GPS si toglie da foto e video prima di mandarli.

**iPhone, nell'app di Home Assistant: niente più striscia vuota sotto
l'orologio.** La plancia sta in due cornici una dentro l'altra, e lo spazio
dell'orologio lo lasciava due volte: una Home Assistant, una lei. Adesso la
posizione si misura fino allo schermo vero, e si rimisura da sola quando lo
schermo cambia — si gira il telefono, si torna nell'app, Home Assistant
sposta la sua tessera.

**Pannello a muro: le persone col loro nome.** Il muro mostrava il nome
dell'account di Home Assistant invece di quello dato nella sezione Persone;
adesso usa lo stesso della plancia, anche in «in casa» e nel riposo.

**Le foto di `/local` non seguono collegamenti che portano fuori da `www`.**
Tolto l'aggiornamento da sé dell'add-on, che non poteva più partire.

## 1.11.5

**Pannello a muro col Fold aperto: il ☰ apre la barra di Home Assistant.**
Oltre gli 870 pixel Home Assistant tiene la barra laterale di lato invece di
aprire il cassetto, e il pannello copriva anche quella: il ☰ funzionava ma non
si vedeva niente. Adesso la barra si apre e il pannello si scosta accanto; un
tocco sul pannello lo rimette a tutto schermo.

**Pannello a muro: le letture in grande, e più caselle.** I sensori che non si
comandano hanno il nome piccolo in alto e il numero grande; la pagina
personalizzata arriva a 16, 20 e 24 caselle.

**Pannello a muro: si sceglie di nuovo da quale plancia prende le cose.** La
tendina «Prende le cose da» torna visibile appena ci sono due plance, con
anche «questa plancia». E la pagina Musica mostra gli altri comandi scelti
accanto al lettore.

**Chiosco su Android: le barre del telefono spariscono davvero.** La plancia
lo dice all'app, che le nasconde e le rinasconde tornando nell'app o aprendo
il pieghevole.

**Pieghevoli e iPhone Duo.** La testata della plancia, fra i 480 e i 768
pixel, prendeva la disposizione dei tablet e si scomponeva: ora è quella del
telefono. Nel navigatore il popup dello svincolo e i pannelli non coprono più
tutta la mappa sugli schermi larghi.

## 1.11.4

**Samsung Z Fold aperto: la barra resta in fondo e il ☰ funziona.** Aperto, lo
schermo supera gli 820 pixel e la barra tornava sospesa come sui tablet; ora
chi tocca lo schermo ha la barra attaccata al fondo a qualunque larghezza. E il
chiosco si decideva solo ruotando il telefono: aprendo il Fold restava a tutto
schermo sopra Home Assistant ormai largo, e il ☰ chiamava il menu dietro la
plancia. Adesso si ridecide quando cambia la misura.

**Pannello a muro: la barra della plancia non c'è mai.** Premendo ☰ il pannello
scende sotto il menu, e la barra della plancia gli passava davanti.

**Widget Auto: le modalità di evcc dalla finestra.** I tasti che evcc dichiara
— Spento, Intelligente, Fast — e la fila «Carica anche senza sole», con le
stesse parole e gli stessi colori della pagina Auto.

**Acqua e gas: la pressione col manometro e il grafico.** La finestra disegna
il manometro con la sua forcella e la linea delle ultime 24 ore, come il
solare termico; e la tessera di chi ha solo la pressione dice i bar invece del
trattino.

**Auto: sotto il tempo che manca, l'ora in cui finisce.** «7H 13M RIM.» e
sotto «FINE ALLE 23:36» (o «FINE DOMANI ALLE ...»), nella pagina e nella
sessione di ricarica.

**L'avviso di sovraccarico torna in Home anche sulla soglia gialla.** Usciva
solo oltre la soglia rossa: chi aveva scritto soltanto la gialla non lo vedeva
mai, anche con la casa ben oltre il limite. Adesso esce su tutte e due, in
giallo fermo o in rosso che respira.

**Navigatore: temperature, velocità e potenza arrivano.** Temperatura della
batteria, velocità e potenza in uso non hanno una casella nella plancia, e
GdANav diceva «non arriva». L'app le trova fra i sensori del dispositivo
dell'auto in Home Assistant, insieme alla temperatura di fuori quando non è
mappata (anche se si chiama «outdoor»).

## 1.11.3

**Nell'app su iPhone la testata non finisce più sotto l'orologio.** Su Luci e
sulle altre pagine il menu, il nome della pagina e l'ora stavano sotto
l'orologio e la batteria del telefono: l'app diceva alla plancia quanto spazio
lasciare in cima, ma una regola per gli iPhone a tutto schermo, più pesante,
rimetteva zero. Adesso vince il più grande dei due.

**«La plancia non è arrivata» tornando nell'app.** Quando l'app resta dietro,
iOS si riprende la memoria chiudendo la pagina; al ritorno l'app lo prendeva
per un errore e chiedeva di riprovare. Adesso la pagina si ricarica da sola,
come fa Safari con una scheda.

**Pannello a muro: il ☰ apre il menu laterale.** Premeva il ☰ della plancia
sotto il pannello, che col chiosco fa uscire la barra in basso. Adesso chiede il
menu a chi ce l'ha: l'app GdAHome apre il suo, Home Assistant la sua barra
laterale.

**Pannello a muro: l'antifurto segue la plancia.** Gli stessi tasti della
sezione Sicurezza — senza quelli tolti in configurazione, con quelli scritti a
mano, con gli stessi nomi e lo stesso tasto acceso — e come «Aperte» gli
ingressi dichiarati per la centrale, non più ogni sensore finestra di casa
(i «Stato finestra» dei termosifoni).

**L'Agenda in Home si riempie da sola.** All'apertura di Home Assistant la
tessera restava col trattino finché non si apriva la sezione Agenda: la prima
domanda degli eventi partiva prima che il collegamento fosse pronto, e il
tentativo dopo aspettava che la Home si ridisegnasse. Adesso riprova da sola,
dopo tre secondi, poi sei, poi dodici.

**Le finestre dei widget con le icone del catalogo.** Finestre: ogni stanza col
suo disegno e il segno della finestra o della tapparella, e in cima quante
finestre sono aperte su tutte, stanza per stanza. Auto: in cima la foto scelta
nella sezione Auto, poi carica, chilometri, la barra fino al traguardo e le
gomme intorno all'auto vista dall'alto. Batterie: le pile disegnate, ogni
sensore col disegno del suo tipo e il livello a forma di batteria. Dispositivi
non connessi: l'icona viene dal tipo del sensore — una finestra è una finestra,
non un termometro. Solare termico: il boiler è un boiler e non un bidone, e la
pressione ha il manometro e il grafico delle ultime 24 ore.

**Pannello a muro, Clima: il comando rapido.** Al posto del solo ⏻ c'è la
pastiglia del comando rapido della plancia, coi gradi e la ventola di quella
stanza: un tocco accende così, un altro spegne. Nel config «A muro» si sceglie
se il ⏻ accende col comando rapido o con l'ultima modalità.

## 1.11.2

**La barra in basso sul telefono, fissa, torna al suo posto.** Con la barra
fissa scelta nelle impostazioni, sui telefoni usciva per metà a sinistra e si
staccava dal fondo: una regola della plancia di prima, pensata per i
dispositivi touch, pesava più di quella che la attacca al fondo. Adesso la
barra fissa sta appoggiata sul fondo, larga quanto lo schermo, subito sopra i
tasti di Android.

## 1.11.1

**Deumidificatori nel Clima** (#205). Un deumidificatore non è un
condizionatore, e messo fra le unità del Clima non si comandava. Adesso ha una
fascia sua nella pagina Clima, sotto la ventilazione: l'umidità di adesso,
l'obiettivo con − e +, l'accensione, le modalità della macchina (Continuo,
Asciuga bucato…), la ventola, e l'avviso «Serbatoio pieno — svuotalo». Si
aggiunge dal Config del Clima scegliendo la sua entità `humidifier`: serbatoio,
umidità, temperatura, ventola e consumo si trovano da soli. Chi l'aveva già
messo fra le unità del Clima lo ritrova lì, senza rifare niente.

**Il pannello a muro si aggiorna subito.** Quando una plancia salva la sua
configurazione, il pannello che legge da lei la rilegge all'istante, senza
aspettare. Il ☰ in cima apre il menu laterale sopra il pannello, e nella
pagina Luci le prese hanno la stessa card delle luci e si accendono davvero.
A riposo l'orologio e le informazioni cambiano posto ogni minuto, così lo
schermo non si segna; e passando davanti si legge anche chi è in casa e
quante finestre sono rimaste aperte.

Ogni pagina del pannello può avere 6, 8 o 12 riquadri, e le pagine sono fino
a otto. Sul telefono i riquadri hanno un'altezza loro invece di riempire lo
schermo. Il meteo è quello scelto nella config della plancia, e dal config
del tablet si passa a tutto il config con «Tutto il config». Nell'app il
pannello è a schermo intero, senza le barre di Android, e di notte lo schermo
si abbassa al minimo invece di restare acceso.

**Telefono:** la barra in basso sta attaccata al fondo, subito sopra i tasti
di Android, senza la striscia di pagina in mezzo. E all'avvio l'app non mostra
più per un attimo «da fuori casa serve Premium» a chi è Premium e non apriva
l'app da qualche giorno.

**Energia:** i nomi lunghi delle stanze stanno dentro i cerchi del flusso,
su due righe se serve, e sul telefono i cerchi stanno più distanti da Casa:
quello subito sotto non tocca più l'anello. Nella vista giornaliera e mensile
il cerchio di un carico che misura solo i watt (il boiler) non mostra più «—»
per qualche istante prima del numero.

**Batterie:** la tessera in Home conta solo le batterie dichiarate nella
scheda Batterie, come la pagina: chi ne ha messe tre non si ritrova più in
copertina il portatile all'1% e altre quaranta pile che non guarda.

**Tutte le finestre dei widget, rifatte una per una.** Toccando una tessera
della Home si apre una finestra disegnata per lei, non più la stessa per tutte
con «Le misure» e «Lo stato»: il numero che conta in grande, i comandi a
portata di pollice, niente nomi tecnici e niente doppioni.

- Luci e Clima aprono sull'elenco da comandare, con le accese in cima: le luci
  sono schede che si illuminano, il clima è arancio quando scalda e azzurro
  quando raffresca.
- Energia dice quanto consuma la casa e da dove arriva (sole, batteria, rete);
  Temperatura mette le stanze dalla più calda; Auto ha l'anello della carica e
  le gomme attorno alla sagoma; il Solare termico disegna pannello e boiler.
- Tapparelle, prese, porte, musica, citofono e robot hanno i loro tasti; le
  porte contano anche il garage aperto.
- Allarme coi suoi modi, telecamere col fotogramma grande, varchi aperti in
  cima, presenza stanza per stanza, fumo, allagamenti con la valvola
  dell'acqua, chi non risponde e le batterie da cambiare.
- Scaldabagno, caldaia, UPS, accumulo, contatori, piscina, irrigazione (con le
  zone da avviare e il tasto per fermarla) e ventilazione.
- Aria, piante, acquario, animali, agenda, rifiuti, allerte e stampanti.
- Elettrodomestici, cottura, mini PC, server e rete, in evidenza, le tue
  sezioni, segnalazioni e assistenza.
- Gli aggiornamenti hanno il logo e il tasto «Installa».

Le azioni delicate — aprire un cancello, chiudere la valvola dell'acqua —
chiedono un secondo tocco. Quello che la casa non sa (la spesa senza un prezzo
del kWh, lo storico dell'allarme) non compare invece di essere inventato.

**iPhone, nell'app di Home Assistant:** le finestre a schermo intero (la luce
col colore, le finestre delle tessere, il config) e l'intestazione della Home
partono sotto la barra di stato, e il tasto «Chiudi» non finisce più sotto
l'ora e la batteria. La finestra della luce si chiude anche con Esc (#214, #215).

**Codice regalo:** si riscatta anche quando l'app non ha ancora aperto il
collegamento con la casa: il codice lo porta il server di GdAHome, e se nemmeno
lui ci riesce l'app aspetta la casa qualche secondo invece di dire subito che
non è collegata.

**Stanze:** in cima alla stanza temperatura e umidità sono arrotondate
(«24,0°», «62%») e non si accavallano più.

**I colori delle tessere sono quelli delle sezioni.** In Home ogni tessera ha
il colore dell'intestazione della sua pagina, e diventa rossa solo quando
segnala qualcosa: una batteria scarica, una porta rimasta aperta, un allarme.

**Navigatore:** la freccia è come quella di Waze, e col traffico il celeste
ai lati della coda si vede bene.

**iPhone:** l'app con l'Apple Watch dentro si costruisce di nuovo per
TestFlight.

## 1.11.0

**GdAHome anche al polso, su Apple Watch e Wear OS.** I comandi rapidi scelti
per l'auto, i dispositivi, le azioni rapide e chi è in casa; e il navigatore,
con la prossima manovra, l'arrivo e «Portami a casa». È la stessa app del
telefono, che la porta sull'orologio, e fa parte di GdAHome Premium. Le
serrature chiedono «Sei sicuro?» prima di partire, al polso e in auto.

**Il config del tablet, e solo quello.** Sul pannello a muro, tenendo premuto
l'orologio (col PIN, se c'è) si apre soltanto la scheda «A muro»; chiusa, torna
il pannello, senza passare dalla plancia classica. Un config aperto dal menu
dell'app toglie subito il pannello e, chiuso, lo rimette.

**Fino a 30 plance con Premium.** Erano otto: adesso una casa ne tiene trenta,
una per ogni tablet e ogni stanza. Nell'app la tendina delle plance scorre.

**Il config fa meno sorprese.** Dopo un azzeramento si vedono solo la Home e
il Config: una sezione si accende quando ci si mette dentro un'entità. Se si
cambia scheda con un'entità scritta e non salvata, la plancia lo chiede prima.
Nella Batteria di accumulo il «Salva pacco» è tornato al suo posto, e
«Aggiungi pacco» non butta più via quello che si stava scrivendo. In Energia
la linguetta Batterie sta in fondo, dopo Temperature.

**Più semplice da configurare.** Ogni pagina sta chiusa in una riga — icona,
nome, tipo — e si apre con un tocco; dentro: nome sul tablet, icona, tipo di
pagina, poi il resto. Orientamento, tema, riposo, notte e PIN stanno in «Altre
impostazioni».

**Una pagina Clima con Caldo e Freddo dentro.** Al posto di due pagine, una
sola con le due linguette, come la sezione Clima; si sceglie su quale si apre.

**Le pagine si cambiano dalle linguette.** Niente più swipe.

## 1.10.11

**La plancia a muro si fa come la vuoi.** In ogni posto delle pagine Stanza e
Scene va qualunque entità di Home Assistant — una presa, una serratura, un
sensore, uno script — o un'azione della plancia, col nome sul tablet, la riga
sotto e il disegno scelti da te; un posto si può lasciare libero. Pagine nuove:
Personalizzata (sei posti tuoi), Tutte le luci, Clima freddo e Clima caldo.
Ogni pagina ha il suo nome, e i tasti dell'Ingresso anche. I campi entità sono
quelli del resto del config.

**Il pannello parte subito.** Il tablet si ricorda licenza e plancia di
origine: niente più plancia classica prima del pannello.

**Caldo e freddo.** Il clima che scalda ha la fiamma e non il fiocco, sul
pannello a muro e nella tessera Clima in Home; il popup «Clima attivi» divide
di nuovo chi raffresca da chi riscalda.

## 1.10.10

**La plancia a muro (Premium).** Una plancia può diventare un pannello per un
tablet a muro o un NSPanel: una schermata sola, comandi grandi, niente menu.
Fino a quattro pagine — Stanza, Scene, Ingresso — con le linguette in alto o
lo swipe, in orizzontale e in verticale; sugli schermi piccoli la forma
compatta, dove un tocco accende la luce e tenendo premuto si apre la sua
finestra. Riposo con l'orologio, schermo nero di notte, risveglio da un
sensore, uscita col PIN tenendo premuto l'orologio. Le stanze, le luci e le
azioni le prende dalla plancia principale: non si configura niente due volte.

**Una plancia nuova sceglie il modello e chi la vede.** In «Plance» si sceglie
Classica o A muro e si spuntano gli utenti, insieme al nome. Quella a muro
nasce già pronta, con le pagine prese dalla principale; l'elenco dice quali
plance partono a muro.

**Il config.** «Dispositivi non connessi» ha il suo disegno nella colonna del
config.

## 1.10.9

**Acquari e terrari negli Animali.** La sezione Animali tiene anche le vasche:
acquari e terrari con temperatura, umidità, lampada riscaldante, UVB e
nebulizzatore, ognuno con i suoi intervalli. Gli acquari di prima ci entrano
da soli.

**Il volume della musica sotto il brano.** La barra del volume occupa tutta la
larghezza della scheda, più facile da prendere col dito.

**Più aree dell'antifurto con un codice solo.** Tenendo premuta un'area se ne
scelgono altre, e si inseriscono o disinseriscono insieme. La finestra rapida
dell'antifurto si aggiorna quando la centrale cambia stato.

**Il navigatore.** Mappa in 3D anche senza guida, audio a tre stati (Tutto,
Solo avvisi, Silenzio), ricalcolo più rapido quando si esce dal percorso, e il
traffico dentro la linea celeste del percorso, come in Waze.

## 1.10.8

**In auto la batteria c'è.** Con la casa Premium il navigatore diceva «La
batteria letta dall'auto fa parte di Premium» e in macchina «Non so quanta
batteria hai», mentre GdAHome la mostrava. Il Premium della casa arrivava
mentre il navigatore si accendeva, e andava perso: adesso lo segue da subito.

**I comandi rapidi in auto senza aprire la pagina.** Le azioni rapide della
plancia arrivano sullo schermo dell'auto appena la casa risponde, anche se
sul telefono non si è mai aperta «Comandi rapidi in auto».

## 1.10.7

**Le persone, scritte bene.** Sotto il nome non compare più «home» né lo
stato grezzo del tracker: solo un indirizzo vero, accorciato a via, numero e
città, oppure niente.

**Le persone di casa nel navigatore.** «Apri in mappa» porta il navigatore
sulla persona, senza calcolare il percorso: la strada si chiede toccando il
suo segnaposto. Sulla mappa di GdANav ci sono tutte le persone della plancia,
e un tasto le inquadra insieme.

**Le tue case.** Il cestino chiede «Eliminare?» e dice cosa succede; la casa
eliminata sparisce subito. In fondo alle pagine si legge solo la versione,
non più l'indirizzo del centralino.

## 1.10.6

**La console in sei sezioni.** La pagina dell'add-on non è più una colonna di
quindici schede: Panoramica, Telefoni, Plance, Licenza, Installatore e
Avanzate, scelte dalle linguette in cima. La Panoramica dice «Come sta la
casa», una riga per ogni cosa che conta, e sotto quello che non va c'è il
perché. Telefoni e plance si rinominano dentro la riga.

**«Ricontrolla adesso» nella Licenza.** Un regalo o un
rinnovo si vedono subito, senza aspettare il giro delle sei ore. Nei giorni di
margine la riga dice fino a quando resta Premium, non una data già passata.

## 1.10.5

**La stanza aperta non è più vuota.** Dalla 1.10.0, aprendo una stanza con la
vista «Tessere» la pagina restava vuota. Adesso si apre di nuovo, con tutte le
sue entità.

**La pioggia solo quando piove.** La pastiglia della pioggia sotto il meteo
compare quando piove davvero, e quella di oggi quando è caduto qualcosa:
niente più «0,0 mm/h» tutto l'anno.

**La Ring nel muro della Sicurezza.** Una telecamera che all'avvio non aveva
detto cosa sa fare restava su «In attesa del fotogramma». Adesso il muro lo
richiede, e il video dal vivo parte come nel dettaglio.

**La stufa a pellet.** Nella Gestione termica c'è la «Stufa a pellet», accanto
a solare, scaldabagno e caldaia, anche più d'una: la fiamma, i fumi, la stanza,
il serbatoio, l'allarme, e i tasti per accenderla e spegnerla, l'obiettivo, la
potenza e il ventilatore. Nessuna casella è obbligatoria: col solo termostato
della stufa la pagina ha già quasi tutto.

**Il secondo serbatoio del pellet.** La caldaia a pellet ha una casella in più,
«Livello del pellet, secondo serbatoio»: in pagina compaiono «Pellet 1» e
«Pellet 2», e ognuno diventa rosso da solo quando sta finendo. Chi aveva messo
la seconda lettura in un'altra casella la sposti in quella nuova.

**In auto la casa è Premium.** Android Auto e CarPlay aprono la casa — i
dispositivi, i comandi rapidi, il cancello «quasi a casa» — solo se la casa è
Premium, come dice la licenza. Senza Premium, in auto compare una pagina che
spiega come attivarlo.

**Più sicurezza per i telefoni abbinati.**

- Un telefono, anche di chi amministra, non può più scrivere automazioni,
  script o scene, cambiare le risorse e le dashboard di Home Assistant,
  toccare blueprint, HACS e backup, né spegnere Home Assistant. L'app non usa
  nessuna di queste cose, e così un telefono perso non diventa una chiave della
  casa. Riavviare Home Assistant e installare gli aggiornamenti dall'app si
  può come prima.
- Il tasto «smetti» della scheda dell'installatore adesso toglie davvero il codice
  dell'installatore: prima la modifica veniva rifiutata, e al riavvio il
  rapporto ripartiva.
- L'add-on non chiede più la cartella degli add-on in scrittura: serviva solo
  all'aggiornamento da sé, che dal negozio non funzionava. Gli aggiornamenti
  arrivano dal negozio, come per tutti gli add-on.

**Il navigatore, nell'app.**

- In guida la mappa non resta più ferma: se il GPS del telefono smette di
  mandare posizioni, e con Android Auto succede, GdANav se ne accorge in pochi
  secondi e lo fa ripartire. Intanto sullo schermo c'è «GPS assente».
- La linea del percorso non resta mai vuota.
- L'autonomia è quella dell'auto anche se la sua lettura è di qualche ora
  prima: non più una stima che col consumo di città arrivava al doppio.
- Con Android Auto, se l'auto passa la sua posizione, GdANav usa quella.

La plancia e la sicurezza arrivano con l'add-on; il navigatore e la casa in
auto con l'app 1.10.5.

## 1.10.4

**La casa di prova può restare Premium.** Chi rivede l'app per l'App Store e
per Google Play entra col codice della casa di prova, e i due negozi vogliono
cose diverse: Google vuole provare tutte le funzioni, e lì chi rivede non può
comprare; Apple vuole provare l'acquisto. Finora la casa di prova andava
passata da Base a Premium a ogni invio. Adesso può restare Premium: sul
telefono entrato col codice di prova la pagina Premium mostra comunque i due
abbonamenti e il tasto per provarli, con una riga che spiega perché.

Sugli altri telefoni non cambia niente: con la casa Premium gli abbonamenti
non compaiono, come prima.

Servono tutti e due, l'add-on e l'app 1.10.4: è la casa che dice all'app
quale telefono è entrato col codice di prova.

## 1.10.3

**Comandi rapidi in auto: c'è «Salva».** Toccando un comando nella pagina
«Comandi rapidi in auto» si apre la sua scheda, col nome, l'icona e la
conferma, ma il tasto «Salva» non compariva: accanto a «Togli» non trovava
posto e non veniva disegnato. Chiudendo la scheda, l'icona scelta si perdeva.
Adesso «Salva» è il tasto grande, largo quanto la scheda, e «Togli» sta
sotto, più piccolo.

**Le schede non finiscono più sotto i tasti di Android.** La scheda di un
comando e quella per crearne uno arrivavano fino al bordo dello schermo,
sotto la barra coi tre tasti: «Togli» si vedeva a metà, e con le scritte
grandi «Aggiungi in auto» ci finiva sotto. Adesso lasciano quello spazio, e
con le scritte grandi scorrono.

Le icone nella lista e nell'anteprima sono quelle che si vedono in auto,
anche per i comandi creati prima che l'icona si potesse scegliere.

La correzione è tutta nell'app: l'add-on cambia solo numero.

## 1.10.2

**In auto «Dispositivi» non chiude più l'app.** Sulla mappa del navigatore,
il tasto con la casa e poi «Dispositivi» facevano chiudere GdAHome. La barra
in alto di quella schermata aveva due tasti scritti, «Azioni» e «Casa», ma
sopra una griglia Android Auto ne accetta uno solo: l'altro dev'essere
un'icona. Adesso le azioni rapide hanno il fulmine, lo stesso della loro
schermata, e «Casa» resta scritto.

**In auto la scheda della colonnina si apre.** Toccando una colonnina sulla
mappa, l'auto mostrava «Si è verificato un errore imprevisto nell'app
GdAHome»: Android Auto rifiutava la scheda disegnata sopra la mappa, un
modello che nella libreria dell'app è ancora sperimentale. Adesso la scheda si
apre come pagina a sé, col cerchio dello stato, la potenza, le prese libere,
il prezzo e «Vai»; la freccia in alto riporta alla mappa.

Le due correzioni sono tutte nell'app: l'add-on cambia solo numero.

## 1.10.1

**La casa di prova.** Nella console dell'add-on c'è una scheda nuova, «Casa di
prova», per chi deve provare l'app senza abitare la casa: chi la rivede per
l'App Store prima di pubblicarla. Fa un codice che vale fino a 7 giorni e per
più telefoni, da mettere nelle note per la revisione, anche come QR da
scaricare. Chi lo usa entra come un utente di Home Assistant che non
amministra, scelto nella scheda, e vede solo quello che vede lui. I telefoni
entrati con quel codice hanno accanto al nome «di prova · fino al …», ed
escono da soli alla scadenza; «Revoca adesso» li fa uscire subito. Il codice
di tutti i giorni resta com'era, e i due non si disturbano.

**Il codice regalo si riscatta anche fuori casa.** Con la casa Base, da fuori
casa l'app non si collega, e il codice regalo si fermava con «La casa non è
collegata adesso». Adesso lo porta il centralino, firmato dal telefono, come
già la ricevuta di chi compra: la casa diventa Premium e l'app entra. Serve
l'app 1.10.1 e l'add-on 1.10.1; con l'add-on di prima l'app dice di
aggiornarlo, e intanto il codice si riscatta dalla console dell'add-on o
dall'app sul Wi-Fi di casa.

**I prezzi della pagina Premium sono sempre quelli del negozio.** L'app
chiedeva prezzi e prova gratuita al Play Store, o all'App Store, una volta
sola, quando partiva. Se restava aperta, la pagina Premium continuava a
mostrare i prezzi di allora, mentre al momento di pagare il negozio chiedeva
quelli nuovi. Adesso li richiede ogni volta che si apre la pagina: si vede
subito un prezzo cambiato o una prova appena accesa, e la prova sparisce a
chi l'ha già usata. Se il negozio non risponde, restano i prezzi di prima.

## 1.10.0

**GdAHome Premium si accende.** Da questa versione una casa è Premium se ha una
licenza, comprata nell'app o regalata, e Base se non ce l'ha. La licenza è della
casa: sono Premium insieme a lei tutti i telefoni abbinati e il browser.

- **Base**, gratis: una casa, la plancia principale, l'accesso dalla rete di
  casa.
- **Premium**: fino a 8 plance e 10 case, l'accesso da fuori casa, la
  configurazione della plancia e i dispositivi Zigbee dall'app, e GdANav
  Premium compreso.

**Premium si compra nell'app GdAHome, sull'iPhone e su Android.** C'è
l'abbonamento mensile e quello annuale, ai prezzi scritti nel negozio, e la
prima volta i primi 14 giorni sono gratis. Si disdice dal negozio, quando si
vuole. Chi cambia telefono ritrova l'abbonamento con «Ripristina
abbonamento»: se sta su un'altra casa, l'app prima chiede, perché un
abbonamento vale per una casa alla volta.

**La casa deve avere l'add-on 1.10.0.** È l'add-on che tiene la licenza della
casa e la rinnova da solo. Con un add-on più vecchio la casa resta Base, e la
pagina Premium dell'app dice di aggiornarlo invece di proporre l'abbonamento:
nessuno paga per una casa che non può diventare Premium.

**Le licenze regalate valgono.** I regali e le licenze
dell'installatore arrivano alla casa da sole. Un codice regalo si riscatta
dall'app per Android, dal browser o dalla console dell'add-on. Sull'iPhone il
codice non si inserisce, per le regole dell'App Store, ma Premium arriva anche
lì, perché è della casa.

**La matricola della casa si copia.** Nella console dell'add-on, scheda
«Licenza», c'è la riga «Matricola di questa casa» con il tasto «Copia»: è
quella che serve a chi deve regalare Premium a questa casa.

**Le icone tornano quelle della 1.8.0, meteo compreso.** I disegni che con la
1.9.2 avevano preso il posto delle emoji non ci sono più: nella Home, nel
meteo, nelle stanze e negli editor tornano le icone di prima. Restano tutte le
novità della 1.9.0 e della 1.9.2, con le icone della 1.8.0: la stanza come
tavola di comandi, le batterie di accumulo, la cottura e i varchi da escludere
dall'antifurto.

## 1.9.2

**Torna la plancia della 1.9.0, con la correzione che mancava.** Tornano la
stanza aperta come tavola di comandi, le batterie di accumulo in Energia, la
cottura negli Elettrodomestici, i varchi da escludere dall'antifurto, i disegni
del catalogo al posto delle emoji, e le correzioni arrivate con la 1.9.0: il
clima acceso dal telecomando, il nome del piano nuovo, la card del Clima sul
telefono e le telecamere nel muro della Sicurezza. Cosa fa ognuna è scritto
qui sotto, nella 1.9.0.

**Perché la 1.9.0 si fermava dopo le azioni rapide.** Nella pagina Sicurezza la
riga delle zone della centrale usava un nome che in quel punto non esiste.
Bastava una zona scritta sulla centrale perché la riga si fermasse con un
errore. La pagina Sicurezza si prepara mentre la plancia si carica, e quell'errore
fermava tutta la parte nuova: restavano la testata, il meteo e le azioni
rapide. Nella casa di prova le zone non ci sono, per questo le prove erano
verdi. Adesso la riga delle zone si disegna, e il lucchetto aperto sta
sull'ingresso escluso, dove deve stare.

**Un pezzo che si rompe non spegne più la Home.** La plancia accende i suoi
pezzi uno per uno: se uno cade lo scrive nella console del browser, e gli altri
partono lo stesso. Rimettendo apposta l'errore della 1.9.0, la Home esce
intera e manca solo la riga delle zone.

**Il no allo spegnimento programmato si legge di nuovo.** Quando Home Assistant
rifiutava uno spegnimento programmato, invece dell'avviso arrivava un errore
della plancia. Adesso compare il messaggio che dice di aggiornare
l'integrazione.

**Dopo un riavvio di Home Assistant il telefono non risulta più staccato.**
Mentre Home Assistant si riavviava o si aggiornava, l'add-on rispondeva al
telefono come a un telefono tolto: l'app diceva «Questo telefono è stato
staccato», smetteva di riprovare e chiedeva di riabbinarsi. Adesso l'add-on
dice «riprova più tardi», e l'app torna da sola appena Home Assistant è di
nuovo su. Un telefono tolto davvero dalla console resta staccato, come prima.

**In auto l'icona del comando rapido la scegli tu.** Nell'app, in «Comandi
rapidi in auto», toccando un comando c'è «Icona in auto»: cancello, porta,
luce, presa, scena, serratura o azione. Si vede su Android Auto e su CarPlay.
La tendina parte dall'icona che il comando ha già in auto, e cambiare solo il
nome non cambia l'icona.

**Il navigatore ricorda la voce spenta.** Se togli la voce, resta tolta anche
quando l'app riparte. Su Android Auto toccare un punto sulla mappa non chiude più
il navigatore, e la scheda della colonnina si apre anche quando lo
stato di adesso non arriva. Agli svincoli la curva si misura senza entrare
nella manovra dopo: con due manovre vicine, una poteva sembrare più stretta o
più larga di com'era.

**L'app nel browser resta in HTTPS.** Il tramite chiede al browser di non
tornare in HTTP per il suo indirizzo, e di chiedere in HTTPS anche le risorse
scritte con l'indirizzo in chiaro.

**Prima di mandare una segnalazione, l'app dice che sarà pubblica.** Sopra
«Manda» c'è un riquadro: la segnalazione diventa una pagina su GitHub che
chiunque può leggere, con le foto e i video, e non va scritto niente di
personale. In inglese le segnalazioni adesso sono tutte in inglese: erano
rimasti in italiano «Foto e video», l'avanzamento degli allegati, l'avviso di
un allegato non partito, lo stato di ogni segnalazione («aperta», «chiusa»),
il conto dei messaggi, e sotto i fumetti «tu» e «chi fa l'app».

## 1.9.1

**Torna la plancia della 1.8.0.** Con la plancia della 1.9.0, su molte case,
dopo le azioni rapide non compariva più niente: né la barra sotto il meteo, né
le tessere, né le stanze, né la configurazione. Succedeva dentro Home Assistant
e nell'app. La plancia della 1.8.0 era quella che funzionava per tutti, e torna
com'era, con le sue icone. La configurazione resta quella di prima: il formato è
lo stesso, e l'add-on tiene comunque le ultime cinque versioni.

Le novità della plancia 1.9.0 per ora non ci sono: le batterie di accumulo, la
cottura, la stanza a tessere, i varchi da escludere dall'antifurto e i disegni
del catalogo al posto delle emoji. Tornano con la prossima versione, quando sarà
chiaro perché su quelle case la plancia nuova non partiva.

**La scheda Licenza della console dice meglio le cose.** Base è una sola
plancia nell'app e nel browser, con l'accesso solo dalla rete di casa. Premium
si acquista dall'app GdAHome per iPhone e vale anche su Android e nel browser.

Il resto della 1.9.0 resta com'è.

## 1.9.0

**In auto c'è il traffico.** La diagnosi di Android Auto sulla 1.8.0 diceva
«Strato del traffico — Non c'è: l'app è senza la chiave TomTom», ed era vero:
l'app del negozio usciva senza la chiave del traffico, in auto e sul telefono.
Adesso ce l'ha, su Android e su iPhone: su Android Auto e su CarPlay le code si
vedono sulla mappa, e i percorsi arrivano da TomTom, con le corsie agli
svincoli.

**Il navigatore conosce le ZTL e le aree pedonali.** «Sulle ZTL mettere se uno
ha o meno il permesso, per escludere o includere quelle strade dal calcolo del
navigatore.» Sulla mappa, sul telefono e in auto, la ZTL è tratteggiata di
rosso col suo stato, per esempio «ZTL · attiva fino alle 18», e l'area pedonale
è a puntini grigi. Il percorso gira al largo delle ZTL attive. La prima volta
che ne attraverserebbe una, il navigatore chiede se hai il permesso e dice
quanti minuti guadagni passandoci: con «Sì» il percorso ci passa, con «No» o
senza risposta la evita. Se la meta è dentro, ti porta al varco. In guida, un
avviso dice la ZTL davanti e se il percorso la evita; a voce, solo quello che
può costare una multa. Nel menu del navigatore, in «ZTL e aree pedonali», si
sceglie se vederle sulla mappa, si accendono gli avvisi e si cambiano i
permessi dati, uno per ZTL. Le zone vengono da OpenStreetMap: 218 ZTL e 6.848
aree pedonali in tutta Italia. Se un orario non si capisce, la ZTL vale come
sempre attiva: è l'errore che non costa una multa.

**Le strade a risparmio, come in ABRP.** «Se lungo il tragitto trova una strada
energy saver, proporla come alternativa indicando quanti minuti in più o in
meno.» Prima di partire, ogni strada proposta ha il suo nome — più rapida,
risparmia energia, tempo simile — con la durata col traffico, i kWh (o i litri,
per un'auto a carburante) e la batteria all'arrivo. In guida, ogni cinque
minuti, il navigatore confronta la strada che stai facendo con le altre. Se una
fa risparmiare almeno la soglia senza costare troppi minuti, o se con le code
davanti fa arrivare prima, te la propone: sul telefono, su Android Auto e su
CarPlay, con quanto risparmi, i minuti in più o in meno e la batteria
all'arrivo. «Prendila» cambia strada; con «Resto qui», o senza risposta per
venti secondi, quella strada non torna. Sulla mappa la strada proposta è verde,
e una strada che entrerebbe in una ZTL attiva senza permesso non si propone. Le
soglie si scelgono nel menu, in «Strade a risparmio».

**In auto la colonnina dice il prezzo.** «Se interrogo la colonnina mi deve dare
indicazione dei prezzi.» Su Android Auto, toccando una colonnina sulla mappa,
la scheda dice la potenza, il gestore, le prese libere e il prezzo della
corrente con cui quell'auto caricherebbe lì. Se il gestore il prezzo non lo
comunica alla PUN, la scheda lo dice. Su Android Auto recente la scheda sta
sopra la mappa, che resta ferma.

**Sulla mappa ci sono tutte le colonnine, anche le lente.** Al Centro
Direzionale di Napoli la mappa non mostrava le colonnine Plenitude da 22 kW: la
potenza minima scelta in «Ricarica», di serie 50 kW, valeva anche per la mappa.
Adesso la mappa e «Colonnine vicine», sul telefono, su Android Auto e su
CarPlay, le mostrano tutte. La potenza minima vale solo per le soste del
viaggio, e si chiama «Soste del viaggio (kW)».

**La stanza aperta è una tavola di comandi.** «Non trovo utile questa sezione
così com'è… è l'unica parte che uso ancora della mia plancia vecchia.» La
stanza era un elenco diviso per tipo, e per comandare quasi tutto bisognava
andarsene. Adesso in cima c'è la card della stanza: il disegno, il nome, il
piano e quante luci sono accese, la temperatura e l'umidità in grande, il clima
coi gradi chiesti, e sulla stessa card Accendi tutto e Spegni tutto. Sotto ci
sono le tessere, due per riga sul telefono e quattro sul computer, ognuna col
suo comando vero: la luce con la levetta e il cursore, la presa coi watt, la
tapparella su, ferma e giù, il clima col meno e il più, la musica coi suoi
tasti. Il resto porta dove portava. Chi preferisce le righe le ritrova in
Config → Stanze, alla voce «Vista della stanza».

**Le batterie di accumulo hanno la loro linguetta in Energia.** «Poter
aggiungere tutte le entità dei BMS, per esempio ho due BMS JK con stati di
carica, stati di salute, correnti e tensioni varie.» Adesso in Energia, accanto
a Istantanea, c'è «Batterie», che compare quando c'è almeno un pacco. In cima
come sta l'accumulo: in carica, in scarica o a riposo, la carica di tutti i
pacchi, quanto passa e da dove arriva, fra quanto è pieno o vuoto, e l'avviso
quando un pacco ha le celle da bilanciare. Sotto c'è una scheda per pacco: la
carica, la salute, tensione, corrente e potenza, le temperature, i cicli e la
striscia delle celle, con la più bassa in ambra e la più alta in verde. Oltre
la soglia di squilibrio — 30 mV di serie — il pacco dice «Da bilanciare». In
Home c'è la tessera «Accumulo». Si configura in Config → Energia → «Batteria di
accumulo», un pacco per riga: alla prima apertura i pacchi di JK, JBD, Daly e
bms_ble si trovano da soli.

**La friggitrice si pilota dagli Elettrodomestici.** «Mi piacerebbe pilotare
la mia friggitrice ad aria della Philips.» Negli Elettrodomestici, accanto a
Panoramica, adesso c'è «Cottura». In cima la risposta grande, «Pronta fra 8
min», col programma, la temperatura e l'ora in cui sarà pronta. La scheda di
chi cuoce ha l'anello che si svuota col tempo, la temperatura col meno e il
più, e i tasti Pausa, Riprendi, +1 min e Stop: ognuno compare solo se è
configurato e se in quel momento ha senso. Sotto, il forno, il piano cottura e
la cappa hanno una riga ciascuno. In Home, mentre cuoce, c'è la sua tessera, e
quando ha finito dice «Pronta». Nel Config gli apparecchi della cucina hanno la
fascia «Cottura» col tasto «Compila», che riconosce l'integrazione
`philips_airfryer` di HACS e Philips HomeID. Il ponte lascia usare i servizi di
cottura di `philips_airfryer` anche a chi non amministra Home Assistant. E la
«Card avanzata» del Config, che si apriva schiacciata in una riga, adesso si
apre per intero.

**Un varco si esclude dall'antifurto.** «Sono tutti binary sensor che già Home
Assistant vede»: e allora l'interruttore dell'esclusione la plancia lo trova da
sola, sullo stesso dispositivo del contatto o col nome `<contatto>_bypass` che
pubblica Risco. Quello scritto nella riga del varco vince sempre. Nella pagina
Varchi il tasto dice «Escludi» o «Includi»: escludere chiede prima sulla card
e lascia cinque secondi per annullare, includere è immediato, e il lucchetto
vale anche qui. Se la centrale rifiuta — molte non escludono ad antifurto
inserito — la card scrive la sua risposta. Nella Sicurezza un varco escluso
porta il lucchetto aperto, e la tessera Varchi in Home dice quanti sono
esclusi.

**Solo disegni del catalogo, niente emoji.** «Non deve esserci nulla che non
sia nel nostro catalogo.» Circa duemila emoji — nel guscio, nella Home, nelle
pagine, nel Config e nella pagina Stanze — sono diventate disegni del catalogo
di casa, con cinque disegni nuovi nello stesso stile: moneta, lente, cestino,
matita e catena. Le icone già salvate nella configurazione restano quelle, e si
disegnano col catalogo quando si mostrano. Restano di proposito solo il
selettore di emoji della chat con l'assistenza e i nomi che scrivi tu.

**La telecamera che non dà la foto si vede anche nel muro della Sicurezza.**
«Ora le telecamere se vado nel dettaglio si vedono regolarmente ma nella
sezione Sicurezza dove c'è l'anteprima non si visualizzano.» Una Ring
`…_live_view` un'istantanea non la dà, e la sua tessera restava su «in attesa
del fotogramma». Adesso, quando la foto non arriva, la tessera prova il video,
senza audio. Per le telecamere che le foto le danno non cambia niente.

**Il clima acceso dal telecomando è acceso dappertutto.** «Ho inserito
l'entità power del climatizzatore ma non mi dà acceso mentre il clima è acceso,
se è stato acceso dal telecomando.» Un climatizzatore comandato all'infrarosso
non dice a Home Assistant che il telecomando l'ha acceso: lo sa la presa, dal
consumo. Con l'entità del consumo e la soglia lo sapeva solo la pagina Clima;
adesso lo sanno anche la Home, le stanze, «Spegni tutto» e i tasti, e il tasto
spegne quello che è acceso invece di riaccenderlo. Senza soglia decide lo stato
del termostato, come prima.

**Il nome di un piano nuovo si scrive di nuovo.** «Nel momento in cui si prova
a mettere il nome del piano non fa scrivere nulla.» Il pannello «I piani della
casa» si ridisegnava a ogni tocco, e la casella perdeva il cursore. Adesso
quello che scrivi resta. **E la card del Clima non sparisce più dal telefono**
con la modalità «In casa» di Tado: una vecchia correzione la scambiava per un
titolo di stanza, e sotto i 760 punti i titoli si nascondono.

**L'app è più veloce, soprattutto fuori casa.** «Tempo di caricamento app
lentissimo.»

- Quando l'app torna davanti dopo un po' in tasca, la plancia è quella di
  prima: il filo si riapre e la pagina resta dov'è, invece di ricaricarsi da
  capo passando tutta dal centralino.
- «Apro la plancia…» se ne va appena la pagina è pronta, senza aspettare
  l'ultima foto e l'ultima istantanea delle telecamere.
- Da fuori casa la plancia arriva prima: i suoi pezzi viaggiano sempre quattro
  alla volta, e ogni file va alla pagina prima di finire sul disco.
- Chi l'ultima volta è entrato da fuori casa non aspetta più la strada di casa
  a ogni apertura.
- Il navigatore non si fa più mandare tutta la casa: chiede solo i sensori
  dell'auto. E le sezioni nascoste dell'app stanno ferme.

**In auto anche senza aprire l'app.** «Se non si apre l'app non lega il GPS e
non legge i dati auto.» Su Android Auto il navigatore riceve la posizione e i
dati dell'auto anche col telefono in tasca e l'app chiusa. Mentre il navigatore
è sullo schermo dell'auto, sul telefono c'è una notifica silenziosa: è quella
che tiene accesa la posizione. E il lucchetto
«all'avvio», se l'hai acceso, adesso chiede anche quando riapri l'app dopo
averla chiusa.

**Premium resta spento.** Nel codice continua il lavoro sulle licenze, ma per
chi ha GdAHome non cambia niente: nessun lucchetto, nessun limite, e da fuori
casa si entra come prima.

## 1.8.0

**La Gestione termica torna a mostrare i numeri.** «Dopo ultimo aggiornamento
al 1.7.0 non funziona più la gestione termica. Prima andava perfettamente.»
Era vero. La 1.7.0 aveva insegnato alle targhette di caldaia e scaldabagno a
salire di scala al migliaio — «1,21 kW» invece di «1211 W», come nel resto
della plancia — e alla pagina mancava il pezzo che lo sa fare. Ogni targhetta
con un numero dentro fermava il disegno: le linguette c'erano, e sotto niente
o la scena di prima senza un valore. Adesso il pezzo c'è, e una prova nuova
controlla in tutta la plancia che ogni file abbia quello che usa: la prova di
prima leggeva la pagina come testo, e il testo era giusto.

**Sotto il meteo porte, finestre e tapparelle si dicono ognuna per sé.**
«“Varchi aperti” somma insieme contatti di porte e finestre. “Finestre aperte”
in realtà conta le tapparelle.» Adesso sono pastiglie diverse: «porte aperte» e
«finestre aperte» contano solo i contatti sull'anta — i `binary_sensor` —,
«tapparelle aperte» conta solo i motori su. E la pastiglia che diceva «porte
aperte» contando le serrature sbloccate della tessera Apri porte adesso dice
quello che sa: «serrature sbloccate». Una serratura sbloccata non è più una
porta aperta, da nessuna parte. Toccando una pastiglia si apre l'elenco di
quello che conta; tapparelle e serrature si chiudono da lì.

**Porta o finestra lo dice il contatto, e lo correggi tu.** Di serie decide la
classe che Home Assistant dà al contatto — `window` è una finestra, tutto il
resto una porta — e un contatto scritto nella casella dell'anta delle Finestre
è una finestra. Dove le classi non tornano, come la centrale che chiama tutto
«opening» o il modulo che chiama porta la finestra del bagno, in Config →
Varchi ogni contatto ha la sua scelta «Porta o finestra». Le pastiglie si
accendono e si spengono nella scheda Home, alla voce «Barra sotto il meteo»: chi
aveva spento «Varchi» trova spente anche «Porte» e «Finestre».

**E nella pagina Stanze vale la stessa regola.** Le «finestre aperte» di una
stanza contavano la tapparella su, e le «porte aperte» la serratura sbloccata.
Adesso contano i contatti, porta o finestra come nei Varchi. Il catalogo dei
disegni ha la finestra aperta.

**La Ring si vede, anche quando nel nome non dice di essere una Ring.** «Ho
delle telecamere configurate ma 2 in particolare non mi hanno mai funzionato in
visualizzazione.» Una Ring il video lo apre in WebRTC dal servizio della marca,
e su un Home Assistant di oggi lo dice soltanto la risposta a una domanda che la
plancia fa all'avvio. Chi apriva il popup mentre quella risposta viaggiava — o
dopo che la prima domanda era caduta — sceglieva senza, e senza una Ring non ha
strade. Adesso il popup la aspetta, e se serve la rifà subito. La tessera «dal
vivo» quella risposta non la leggeva nemmeno: adesso sì. Una telecamera che sa
soltanto il WebRTC di Home Assistant ha venticinque secondi per svegliarsi, come
le altre in cloud, anche se la marca nel nome non c'è; l'offerta è fatta come
quella del lettore di Home Assistant; e una strada caduta dopo il suo tempo
intero non si riprova da capo subito dopo.

**Il nome stream go2rtc non tiene più ferme le telecamere dentro Home
Assistant.** Quel nome si parla con l'estensione go2rtc da un filo suo, e da
dentro Home Assistant quel filo non arriva: la strada cadeva sempre, e intanto,
essendo quella scelta, teneva ferme le strade che lì dentro funzionano. Adesso
da dentro il nome si lascia stare e la telecamera passa dalla sua entità. Con un
indirizzo rtsp:// la scheda Telecamere propone come prima strada l'entità
dell'integrazione che la telecamera ha già — Reolink, Tapo, Hikvision —, e da
dentro Home Assistant non scrive più da sola un nome che non servirebbe.

**L'ora di avvio di un ciclo la sa la casa, e adesso gliela chiediamo.** «Quando
guardo la sezione elettrodomestici segna inizio ciclo anche se è già iniziato da
1 ora.» Il contatore dei cicli sapeva già distinguere «l'ho visto partire» da
«l'ho trovato già partito», e nel secondo caso scriveva «da prima di» — onesto,
ma l'ora era comunque quella in cui si era guardato. Adesso, quando l'avvio è
una supposizione, si chiede a Home Assistant la storia di quell'apparecchio e si
va a vedere quando si è messo in funzione davvero. Una domanda per ciclo, e solo
per i cicli trovati già in giro. Senza Recorder non cambia niente: resta la
supposizione di prima, segnata come tale.

**Il contatore di sempre non passa più per il consumo di oggi.** «Nella sezione
dei consumi giornalieri degli elettrodomestici, per la lavatrice viene
visualizzato il consumo totale cumulativo invece del consumo della singola
giornata.» Quando la casella dell'energia giornaliera contiene lo stesso sensore
di quella del totale, non sono due misure: è una misura sola, copiata. Adesso si
riconosce, e quel contatore risponde come gli altri contatori — col consumo del
giorno ricavato dal Recorder — invece di mostrare i kilowattora di tre anni.

**Gli animali di casa hanno la loro tessera in Home.** «La sezione animali non
appare nei widget della home»: e infatti non c'era. Adesso la tessera dice
quanti sono e cosa vogliono adesso — la ciotola, l'acqua, la lettiera — si
ordina e si spegne come le altre, e da lì si apre la sezione.

**Le stanze in Home si spengono senza entrarci.** «Nelle stanze della home dove
compare la lucina quando sono accese le luci, si può spegnere tutto senza
entrare nella stanza?» Adesso sì. In fondo alla card di ogni stanza ci sono i
tasti di quello che è acceso e si può spegnere — le luci, le prese, il clima —
col numero di quante cose spegne ognuno. Il tocco chiede prima di fare
(«Spegni 2 luci?»), e dopo resta per cinque secondi il modo di tornare
indietro. Il resto della card porta dentro la stanza, come prima.

**E la card è nuova.** È una tessera come quelle dei widget che le stanno
sopra: il disegno della stanza, il nome, i gradi grandi, e sotto a parole
quello che è acceso ma non ha un tasto — «Tapparelle · Musica». Si accende di
giallo quando è accesa la luce, che è la cosa che si guarda da fuori.

**Il clima si spegne da fuori anche nella pagina Stanze**, come le luci e le
prese. E chi annulla lo ritrova nel modo in cui era — un condizionatore spento
mentre raffrescava torna a raffrescare, non a quello che sceglie
l'integrazione.

**Una luce chiusa col lucchetto non entra più nel conto di quello che si
spegne.** Il comando se lo rifiutava già, ma la domanda diceva «Spengo 2 luci?»
e se ne spegneva una.

**L'acqua e il gas hanno la loro sezione.** Tre richieste, la stessa cosa:
«manca una sezione per monitorare portata e pressione dell'impianto idrico di
casa, magari anche l'addolcitore per vedere il livello del sale», «sezioni come
consumi e contatore acqua e energia gas», «una sezione consumo gas». Adesso c'è
«Acqua e gas»: in cima quanta acqua si è usata oggi, poi la pressione sulla sua
forcella — la stessa barra del pH della piscina — la portata, i giorni di sale
che restano all'addolcitore, e il gas di oggi e del mese in metri cubi, in
kilowattora e in euro. I numeri li dà il Recorder di Home Assistant, e ogni
mese si confronta col mese prima.

**E se l'acqua non si ferma mai, lo dice in rosso.** Una casa usa l'acqua a
colpi — la doccia, la lavatrice, lo sciacquone — e fra un colpo e l'altro la
portata torna a zero. Quando resta sopra zero per tre ore di fila è una
perdita: la pagina lo scrive grande («Scorre da 3 ore»), aggiunge se in casa
non c'è nessuno, e diventa l'elenco a semaforo dei Varchi, un contatore per
riga. Chi non ha il sensore di portata ha lo stesso controllo dal contatore:
un giorno intero senza un'ora ferma. La tessera in Home si accende di rosso
con le stesse parole.

**Si configura come le altre schede.** Nel Config, famiglia «Clima e acqua»,
ogni riga è un sensore con il suo nome, il disegno e cosa misura; il prezzo
dell'acqua e del gas, il coefficiente della bolletta e la forcella della
pressione stanno dentro la riga a cui servono. La prima apertura della scheda
prende i contatori che Home Assistant dichiara; la sezione compare nella barra
solo quando ha almeno una riga. Il catalogo dei disegni ha tre oggetti nuovi:
il contatore, il manometro e la fiamma del gas.

**Le piante dicono quando vogliono l'acqua.** «Impostando una soglia minima ti
avverte quando è ora di innaffiare, oppure anche se è ora di innaffiare ma è
prevista pioggia a breve eviti di farlo.» Adesso c'è «Piante»: in cima quante
sono da innaffiare e quali, sotto l'elenco a semaforo dei Varchi — rossa la
pianta asciutta, verde quella che sta bene — e per ogni pianta l'umidità della
terra sulla forcella della piscina, con la temperatura quando il sensore la
misura. Ecowitt WH51 e WH52, Tuya, Xiaomi: basta che dia la terra in percento.

**E se sta per piovere, aspetta.** Una pianta segnata «all'aperto» con la
terra asciutta guarda le previsioni del meteo di casa: se nelle prossime dodici
ore arrivano almeno cinque millimetri non chiede acqua, e la sua riga lo dice
— «Piove fra 4 ore: 8,5 mm». Il ficus in salotto la pioggia non la prende, e
non aspetta. La spunta è per pianta, spenta di serie.

**Sa anche quando l'hai innaffiata, e quando toccherà di nuovo.** Dalle medie
di ogni ora del Recorder un'innaffiata è un salto della terra in poche ore:
la riga dice «ultima acqua 6 giorni fa», e per chi sta bene fra quanti giorni
arriverà alla soglia, al passo con cui si sta asciugando. La tessera in Home
dice quante ne hanno sete e chiede attenzione come la batteria da cambiare; chi
aspetta la pioggia non la accende.

**Si configura come le altre schede**, in «Clima e acqua»: il sensore della
terra, il nome, il disegno, la temperatura accanto, la soglia sotto cui è da
innaffiare e quella sopra cui è troppo bagnata. La prima apertura prende i
sensori della terra che Home Assistant ha trovato, e propone la temperatura
dello stesso vaso. Il catalogo ha un disegno nuovo: la pianta nel vaso.

**L'acquario ha la sua sezione.** «Si potrebbe inserire una sezione con
l'acquario?» Adesso c'è «Acquario»: in cima come sta la vasca — tutto nella
norma, l'acqua troppo calda, da rabboccare, il cambio d'acqua da fare —, sotto
le luci, il filtro e il riscaldatore sulle mattonelle della piscina, che si
accendono e si spengono con un tocco (il lucchetto vale anche qui), e la
temperatura e il pH sulla forcella della piscina: di serie 24–27 °C (75–81 °F
con un sensore in Fahrenheit) e 6,5–7,5, da cambiare riga per riga.

**Il livello dice quando rabboccare.** Un galleggiante dice alto o basso; un
sensore di livello in percento dice anche fra quanti giorni arriva alla
soglia, dalle medie di ogni ora del Recorder, al passo con cui l'acqua cala.

**E il cambio d'acqua ha il suo anello.** Di serie ogni quattordici giorni:
l'anello si riempie un giorno alla volta, «✓ Fatto oggi» lo segna — e per
cinque secondi si può annullare —, e quando è ora diventa ambra e conta i
giorni di ritardo. La tessera in Home dice la temperatura e chiede attenzione
solo quando c'è da fare: un valore fuori norma, il rabbocco, il cambio in
ritardo.

**Si configura come le altre schede**, in «Clima e acqua»: in cima il nome
della vasca, i litri, ogni quanti giorni si cambia l'acqua e quando è stata
cambiata l'ultima volta; ogni riga è un'entità con cosa è — temperatura, pH,
livello, luci, filtro, riscaldatore — e la sua forcella o la sua soglia. La
prima apertura prende le entità che nel nome hanno acquario, reef o pesci. Il
catalogo ha un disegno nuovo: l'acquario.

**La TV ha il suo telecomando.** «Sarebbe possibile usarle anche qua per
spegnerle, accenderle ed usare il loro telecomando virtuale se disponibile?»
Accendere e spegnere è uscito nella 1.6.8; adesso c'è l'altra metà. Nella
pagina Musica, sotto la scheda di una TV accesa, ci sono la croce con OK in
mezzo e, sotto, indietro, la schermata iniziale, il menu e i canali: gli
stessi tasti quadrati della scheda, con OK del colore del tasto in mezzo. Da
spenta il telecomando non c'è, e per accenderla c'è già il tasto.

**Ogni tasto ha il nome che gli dà la sua integrazione.** Home Assistant non
dice quali tasti sa ricevere una TV, e un nome sbagliato non dà errore: non fa
niente. Quindi la plancia chiede al registro di che integrazione è la TV, e
conosce i tasti di Samsung (integrazione Samsung Smart TV), LG webOS, Sony
Bravia, Philips, Android TV e Google TV, Apple TV e Roku. Per ognuna ci sono
solo quelli che l'integrazione documenta: su Apple TV i canali non ci sono, e
non compaiono. Un'integrazione che la plancia non conosce non ha telecomando.
LG un'entità `remote` non ce l'ha: i tasti li prende la TV con
`webostv.button`, e il ponte adesso lo lascia passare a tutti. Solo quello:
`webostv.command` resta a chi amministra.

**E il volume a passi.** Quasi tutte le TV il volume lo sanno solo alzare e
abbassare, e la scheda guardava solo il cursore: adesso chi il cursore non ce
l'ha trova − e +.

**Si configura dove si configura la TV**: in Config → Musica, nella riga del
lettore, la casella «Telecomando» con l'entità `remote.*`. Chi aggiunge la TV
dal menu delle integrazioni se la trova già scritta, e il telecomando che
porta il nome della TV e viene dalla stessa integrazione si trova da solo.
Sotto la casella la scheda dice cosa ne verrà fuori — «Samsung Smart TV: le
frecce, OK e gli altri tasti compaiono sotto la scheda, a TV accesa» — o
perché non comparirà niente.

**Le azioni rapide si dividono in gruppi.** «Ho notato la necessità di poter
avere una divisione delle azioni rapide in gruppi (tapparelle luci clima…).»
Il gruppo è una parola scritta accanto all'azione: in Config, nella riga di
ogni azione rapida, c'è la casella «Gruppo», coi nomi già usati proposti. Le
azioni con lo stesso gruppo — «Luci» e «luci» sono lo stesso — stanno insieme
nel vassoio della Home, sotto un titolo col segno della prima azione, il nome
e quante sono accese. Chi non scrive nessun gruppo non vede niente di
diverso: una fila sola, come oggi.

**E un gruppo si chiude con un tocco sul titolo.** Da chiuso il titolo dice
lo stesso quante sono accese, o quante azioni ci sono dentro. Resta chiuso su
quel telefono: è una cosa di chi guarda, non della casa, e sugli altri
schermi resta aperto. I tasti non cambiano posto: si vedono raggruppati, ma
per chi li colora, ci disegna il simbolo o ci posa la copertina restano
nell'ordine in cui sono scritti.

**La mappa della rete Zigbee arriva.** L'app aspettava venti secondi, e il
ponte per fare il giro di tutti i dispositivi ce ne mette fino a novanta: la
risposta arrivava sempre quando l'app aveva già rinunciato. Adesso per quella
domanda sola aspetta due minuti. **E un dispositivo eliminato non resta più
lì:** quando non risponde alla rimozione gentile, l'app lo dice e chiede se
toglierlo per forza, scrivendo cosa costa — dopo va riassociato a mano.

**Nell'app, due cose storte raddrizzate.** Nelle mattonelle del menu il
disegno e la scritta stavano appoggiati all'angolo invece che in mezzo; e sopra
la barra di sistema di Android la barra della plancia lasciava diciotto punti
di vuoto, che si vedevano scorrendo.

**Il navigatore conosce tutte le colonnine d'Italia, e sa quali sono
libere.** GdANav arriva all'ultimo. Le colonnine vengono dalla Piattaforma
Unica Nazionale, dove i gestori le devono scrivere, e sulla mappa ci sono
tutte — più di quarantacinquemila — non solo le venticinque più vicine, coi
nomi dei gestori al posto delle sigle. Lo stato di adesso, libera, occupata o
guasta, si chiede alla PUN per tutta Italia in una volta, ogni dieci minuti
mentre l'app è davanti, e ogni icona prende il suo colore. Nel cerchio c'è il
numero delle prese, non delle stazioni.

**Il percorso sceglie le soste libere.** «Nel calcolo del percorso devi vedere
quelle libere e in servizio.» Quando il viaggio chiede una ricarica, fra due
colonnine buone vince quella che ha una presa libera adesso, e una guasta o
tutta occupata passa dietro. Dove un gestore lo stato vero non lo manda — e
scrive «libera» qualunque cosa succeda — il navigatore non gli crede: quella
colonnina resta senza stato, invece di dirsi libera.

**E i prezzi, come il gestore li comunica alla PUN.** «Riesci a mettere anche i
prezzi di ricarica?» Nella scheda della colonnina c'è quanto costa il
kilowattora in alternata, in continua e ad alta potenza, la sosta al minuto e
lo scatto d'avvio. Arrivano con lo stato, senza una domanda in più; chi non li
comunica, la scheda lo dice invece di tacere.

**Le corsie agli svincoli tornano**, anche coi percorsi di TomTom: le frecce di
ogni corsia, accese quelle giuste. **E il traffico in auto** ha le linee più
spesse, e quando non si vede la voce «Android Auto» del menu di GdANav dice
dove si ferma: se lo strato c'è, se i riquadri arrivano da TomTom o tornano con
un errore, quante code ci sono sullo schermo.

## 1.7.0

**GdAHome Premium esiste nel codice, e resta spento.** Fin qui era un progetto
scritto e niente altro: nessun file delle licenze, il
centralino che non chiudeva nessuno, e nell'app la parola «premium» in un posto
solo — per dire che Premium non c'era. Adesso c'è tutto: il quadro che rilascia
i gettoni firmati e controlla le ricevute con Google e Apple, l'add-on che tiene
la licenza della casa e la rinnova ogni sei ore, il centralino che la fa
rispettare, l'app con l'acquisto, i codici regalo e i lucchetti, e i pacchetti
di licenze da dare agli installatori.

**E oggi non cambia niente per nessuno.** L'interruttore è uno solo — la chiave
pubblica delle licenze — ed è vuoto: nessun gettone vale, l'add-on non limita
niente, l'app non mette lucchetti, il centralino lascia passare tutti. Chi ha
GdAHome installato non si accorge di nulla, e l'accesso da fuori casa resta di
tutti. Si accende un altro giorno, con `strumenti/accendi-gli-acquisti.mjs`, che
di suo non accende niente: guarda e racconta a che punto si è.

**Prima di accenderlo c'è un numero da guardare**, e prima non c'era. Il
controllo del centralino si accende insieme alla chiave, e una casa con l'add-on
vecchio il gettone non lo manda affatto — non perché non paga, ma perché quella
versione del ponte le licenze non le conosce: si chiuderebbe fuori da sola. Nei
numeri del centralino adesso c'è `pronte_alla_licenza` accanto a `case`: quante
delle case collegate sanno dire la loro licenza. Finché il primo è sotto il
secondo, accendere lì vuol dire togliere l'accesso da fuori a quella differenza,
e adesso si sa a quante case invece di scoprirlo dalle telefonate.

**Le stanze occupate, sotto il meteo, adesso si aprono.** Segnalato dal gruppo:
toccando «2 stanze occupate» non si apriva niente, al contrario di luci o
varchi. Le pastiglie che contano si portano dietro l'elenco di quello che
contano, e il tocco apre quello; le stanze però sono nomi di posti, non entità,
e l'elenco si costruiva solo da righe con un'entità dentro. Restava vuoto.
Adesso la finestra si apre con le stanze dentro, senza il tasto «spegni» — una
stanza non si spegne — e la riga sotto il titolo lo dice invece di promettere un
gesto che non esiste.

**Le unità di misura, giuste dappertutto.** Le bolle dell'Energia dicevano «6011
W»: watt veri, ma non è come si scrive una potenza, e quattro cifre in un
cerchio si contano invece di leggerle. Adesso al migliaio si sale — `6,01 kW`,
`1,23 MW`, e `1000 kWh` diventano `1,00 MWh` — con tre cifre che contano e la
virgola dove ci va. La regola sta in un posto solo e la usano tutti: le bolle,
l'analisi, le finestre dei carichi, le tessere, l'UPS, gli impianti termici e i
due gusci. E la bolla della batteria, che da quel cambio andava a capo su tre
righe, adesso sta su una: il carattere si stringe quel tanto che basta.

**Nessun segreto in una repository che tutti possono leggere.** Questa
repository è pubblica e deve restarlo — è lei l'archivio di add-on che Home
Assistant legge — quindi una credenziale che ci entra è pubblica per sempre:
cancellarla dopo non la toglie dal commit di prima. Adesso c'è un guardiano fra
le Prove (`npm run check:segreti`) che guarda i file tracciati e cerca le forme
il cui incontro è sempre una perdita vera.

## 1.6.11

**Quello che il negozio racconta dell'app adesso è l'app che c'è.** Le
«Novità» del Play Store erano ferme alla 1.6.4 e parlavano del cruscotto della
casa in auto: quanto tira, quanto fa il sole, chi è rientrato. Solo che da due
versioni in macchina c'è un navigatore, e l'app si dichiara a Google come tale.
Un revisore che legge quel testo accanto a quel manifesto trova due cose che
non si somigliano, ed è il genere di scarto che fa rimandare indietro un'app
per l'auto. Adesso il testo dice il navigatore, e la casa dopo.

**E la stessa versione si porta su più piste in una volta.** Il numero di
versione è unico per tutta l'app e il negozio uno già visto lo rifiuta: «la
metto anche su beta» non si faceva ricaricando, si faceva bruciando una
versione. Adesso le piste si scrivono con la virgola — `internal,alpha,beta` —
il pacchetto sale una volta sola e va su tutte. `production` resta a parte:
vuole la sua spunta, viaggia per ultima e in un giro suo, così se il negozio la
nega — e a un account nuovo la nega finché la prova chiusa non è finita — quello
che era già andato sulle altre resta dov'è.

**E la prova ha già trovato qualcosa.** Chieste tre piste, il negozio ha preso
`internal` e `alpha` e su `beta` — che nella console non è mai stata preparata —
ha risposto «500, Internal error». Stando tutte nella stessa modifica quel 500
si è portato via anche le due che erano andate: in un rilascio vero non avrebbe
pubblicato niente, per colpa di una pista che non c'entrava. Adesso la prima
pista viaggia col caricamento e le altre una per una, così quella che non prende
resta l'unica che non prende. In prova invece vanno tutte insieme, ed è voluto:
una prova serve a scoprire la pista che il negozio non vuole prima di spenderci
sopra un'etichetta, e per scoprirla bisogna chiedergliele tutte.

Dentro non cambia niente: è la stessa 1.6.10, con un numero nuovo perché
un'etichetta non si sposta.

## 1.6.10

**Le modalità di ricarica le dice evcc, non le sa a memoria GdAHome.** evcc ha
rifatto le sue modalità: `pv` adesso si chiama **smart** — «intelligente», e
copre anche chi il fotovoltaico non ce l'ha e usa evcc per le tariffe orarie —
e `minpv` non c'è più. Qui i quattro tasti erano scritti a mano, e il tasto
acceso si cercava per nome: da quando evcc risponde `smart` non si accendeva
più niente, mentre il comando partiva lo stesso. Un tasto che fa quello che deve
e sembra rotto. Adesso i tasti sono quelli che l'entità dichiara davvero, con le
loro parole: chi ha evcc nuovo ne vede tre, chi ha il vecchio resta con quattro,
e al prossimo cambio di nomi non si rompe niente. La modalità rapida si chiama
**Fast**, come nella tendina di Home Assistant, e non più «Subito».

**E «Always charge» ha il suo posto.** Quello che faceva `minpv` — non fermarsi
mai, tenere almeno il minimo anche oltre il surplus — in evcc è diventato
un'opzione a parte, che si affianca a «intelligente» invece di sostituirla.
Nella configurazione c'è la sua casella, accanto a quella della modalità; nella
console della ricarica compare sotto i tasti, col suo titolo — «Tieni il minimo,
anche quando il sole non basta» — e tre scelte: **Mai**, **Sempre**,
**Stavolta**. Si vede solo dove ha senso: da spenti non si carica, e in Fast si
carica al massimo comunque.

**Il navigatore in auto risponde a «Ok Google, portami a…».** GdANav arriva
all'ultimo, e con lui i requisiti che Google mette ai navigatori: in guida la
manovra, le corsie e l'orario di arrivo li disegna Android Auto nelle sue schede
— sulla mappa restano la velocità, il limite e gli avvisi — la prossima svolta
va anche al quadro strumenti, c'è la notifica di navigazione, e la voce usa il
canale della navigazione, quindi abbassa la musica invece di sovrapporsi. Le
richieste di navigazione da altre app e dall'assistente adesso arrivano: con le
coordinate si parte subito, con un indirizzo si cerca e si va.

**E la scheda dell'auto, quando i dati non ci sono, dice perché.** Non più un
riquadro vuoto: relè non raggiungibile, Home Assistant non collegato, nessuna
auto elettrica nella plancia, sensore della batteria mancante o muto. Dice dove
si ferma il filo, invece di lasciare a indovinare.

## 1.6.9

**In macchina parte il navigatore.** GdANav — il navigatore che finora era
un'app a parte — adesso è dentro GdAHome, come voce «GdANav» del menu, e in
Android Auto è quello che si apre salendo in macchina: la mappa davanti, e la
casa dietro un tasto. È l'app di sempre, con lo stesso nome e la stessa firma:
non c'è niente da installare in più e niente da abbinare. Sul telefono la
sezione si accende la prima volta che la si apre e poi resta accesa — si torna
alla plancia e la guida continua. Nella webapp non c'è: è roba da telefono.

**L'auto della plancia arriva al navigatore da sola.** Nessun codice, nessun
QR: la casa è già collegata, e il navigatore legge dalla sezione Auto l'auto
attiva — nome, marca, modello, capacità — e i suoi sensori: batteria,
autonomia, ricarica, potenza, posizione, contachilometri, temperatura. In
tempo reale, con le unità già convertite. Se cambi auto nella plancia, il
navigatore se ne accorge in quel momento. Le termiche restano fuori, perché di
autonomia elettrica non ne hanno.

**I comandi rapidi in auto: scelti sul telefono, premuti sulla mappa.** Dal
menu di GdANav si compone la griglia — fino a dodici, i primi sei su ogni
auto, gli altri dove lo schermo è più grande. Dentro ci vanno le azioni rapide
della plancia, tutte, e le cose di casa che si premono: scene, script,
cancelli e tapparelle, serrature, luci, prese, pulsanti. Ce ne puoi anche
creare di tuoi — dispositivo, cosa fa, il nome sul tasto — e chiedere la
conferma dove serve. Una serratura la conferma sempre. In macchina il tasto
con la casa, sulla mappa, apre la griglia.

**«Quasi a casa».** Avvicinandosi a casa, l'auto propone un comando — il
cancello, il garage, quello che hai scelto tu — con «Fallo» o «Non ora». La
distanza la decidi: da 100 metri a 2 chilometri, mezzo chilometro se non
scegli. Lo propone solo se prima eri lontano davvero, così non lo ripete
girando intorno all'isolato.

**Il menu laterale ridisegnato.** In testa la casa, e sotto la tessera di
GdANav, viva: batteria, nome e autonomia dell'auto, e i due tasti «A casa» e
«Al lavoro» che accendono il navigatore e calcolano il viaggio. Le altre voci
in tre gruppi — Casa, Avanzate, Aiuto — e l'aiuto in fondo, dove si cerca.
Con più di una plancia nella casa, la tessera della plancia dice quale stai
guardando e apre la tendina per cambiarla.

**Le fasce del dispositivo dicono quali kilowattora prezzano.** Nel dettaglio
di un dispositivo, la riga di una fascia metteva accanto i kilowattora
_totali_ e gli euro _della sola rete_: due basi diverse sulla stessa riga, e i
conti non tornavano — 21 euro sopra e 12 sotto, sugli stessi consumi. Il sole
non si paga, ed è giusto che gli euro siano quelli della rete: adesso la riga
lo scrive, «di cui dalla rete», e la nota sotto porta tutti e tre i numeri.

**La mappa dei flussi dice quando i suoi numeri non possono essere veri.**
«Vedo tutto ma il flusso verso casa non va»: il disegno era fedele — la
batteria diceva di caricarsi, e con quell'ingresso le linee giuste erano
quelle — solo che entravano 24 watt e ne uscivano 1346. Una cosa che non
esiste, e la plancia la disegnava con sicurezza. Adesso quando quello che esce
non può venire da quello che entra lo dice, e segna la casella sospetta: nove
volte su dieci è il segno della batteria o della rete, girato. Parla solo
davanti a un caso impossibile — più del doppio, almeno trecento watt di
scarto, due letture di fila e tutti e quattro i sensori dichiarati — perché un
falso allarme qui manda a cercare un guasto che non c'è.

**Un varco si esclude dall'antifurto, senza uscire dalla plancia.** Chi ha una
centrale lo fa di continuo: la finestra del bagno resta aperta di notte, e
prima di inserire l'antifurto quella zona la si esclude. Le centrali
pubblicano accanto a ogni contatto l'interruttore che serve — Risco lo chiama
`bypass` — e adesso lo si scrive nella riga del varco, in configurazione, con
la proposta già pronta. Da lì in poi sulla carta c'è lo scudo, e il conto in
cima dice quante sono escluse, accanto a quante sono aperte: chi sta per
inserire l'antifurto lo deve sapere prima, non scoprirlo dopo. Una finestra
esclusa resta contata fra le aperte, perché aperta è: l'esclusione parla alla
centrale, non all'infisso.

## 1.6.8

**L'avviso «Statistiche a lungo termine mancanti» non parla più alla prima
lettura.** Era la frase che manda a controllare i sensori, e la si scriveva
appena una casella tornava vuota — ma vuota non vuol dire sconfigurata: vuol
dire che il Recorder non ha risposto _adesso_, cosa che succede proprio quando
l'add-on è appena ripartito e il database è ancora freddo. Cioè nel momento in
cui uno apre la plancia dopo un aggiornamento. Un attimo dopo la stessa domanda
si riempie, l'avviso sparisce da solo, e chi l'ha letto è già andato a cercare
un guasto che non c'era. Adesso parla solo di quello che manca due letture di
fila.

**Il sensore della pioggia si trova, cercandolo.** Le due caselle — intensità
e millimetri caduti oggi — ci sono da sempre in Home → «Barra sotto il meteo»,
e sono le stesse che guarda l'Irrigazione. Ma la ricerca nella configurazione
cammina sui valori già salvati, e una casella mai riempita un valore non ce
l'ha: chi cercava «pioggia» leggeva «Nessuna configurazione contiene questa
parola», che si legge in un modo solo. Adesso la ricerca porta dritto alle
caselle anche da vuote, sotto «Dove si configura» — e con loro tutte e cinque
quelle della barra, compresa la cassetta della posta.

**La TV si accende dal tasto che dice «Accendi».** Una TV si mette fra i
lettori, e accenderla si poteva già — ma il tasto mostrava il triangolo di
«Riproduci», che su un televisore spento non si legge come «accendi». Peggio:
un televisore che la pausa non ce l'ha — quasi tutti, perché non riproduce
niente di suo — da acceso rispondeva a quel triangolo con un servizio che Home
Assistant accetta e non esegue. Adesso il tasto in mezzo dice quello che fa:
«Accendi» se è spenta, la pausa solo a chi la pausa ce l'ha, e niente dove non
c'è niente da premere. Anche l'azione rapida su una TV accesa adesso la spegne
invece di non fare nulla.

**Il contatore totale tolto resta tolto.** Nella scheda di un elettrodomestico,
svuotare la casella del contatore totale e salvare: riaprendo, il valore era
tornato. Non era il salvataggio — era la riapertura, che se la casella la
trovava vuota se la ricompilava da sola pescando fra le altre entità. Adesso
una scelta fatta resta fatta, anche quando la scelta è «nessuna».

**Nel cruscotto, «telefoni collegati» non erano telefoni.** Diceva 22 dove i
telefoni con l'app erano molti meno: contava i _collegamenti_ aperti verso il
centralino, che sono un'altra cosa. Adesso sono due numeri, e dicono quello che
sono: **collegamenti aperti** e **app aperte**.

## 1.6.7

**Stesse cose della 1.6.6, con un numero nuovo.** La 1.6.6 era stata caricata
sulla pista chiusa e li' si e' fermata: il negozio la tiene come «non ancora
mandata in revisione», e il suo numero — una volta usato — non si puo' riusare
su un'altra pista. Questa e' la stessa identica versione col numero avanti di
uno, per poterla portare sulla pista interna, che non aspetta la revisione.

Dentro non cambia niente rispetto alla 1.6.6: in macchina si vedono i
dispositivi e si premono, il sole e le persone stanno dietro il tasto «Casa»,
e dentro casa plancia, ponte e cruscotto sono quelli di prima.

## 1.6.6

**In macchina si vedono i dispositivi, e si premono.** Fino a ieri GdAHome in
auto apriva tre numeri del fotovoltaico e due tasti per altre due schermate:
informazioni sulla casa, non roba da premere. Adesso la prima cosa che si vede
è la griglia dei dispositivi — sei, col nome, com'è messo ognuno e un tocco per
girarlo. Davanti le porte e i varchi, che sono quello che si preme arrivando;
dietro le luci e le prese rimaste accese, che sono la domanda opposta: sono
partito e ho lasciato acceso?

Quali sei li sceglie la plancia, e non si sceglie niente di nuovo: le porte
sono quelle di Sicurezza, i varchi quelli dei Varchi, luci e prese quelle delle
loro tessere. Anche le parole («Aperto», «Accesa») arrivano fatte da lì — due
parole diverse per lo stesso stato, una in macchina e una sul divano, sarebbero
due stati per chi le legge.

**Il sole e chi c'è in casa non spariscono:** stanno dietro il tasto «Casa», in
alto, e sono diventati una schermata sola invece di due. In macchina i tocchi
si contano.

Fuori dalla griglia restano la serratura e il lettore, apposta: il comando
giusto dipende da com'è messa l'entità **adesso**, e una ricetta scritta
mezz'ora fa chiuderebbe una porta che intanto qualcuno ha aperto.

**Perché tutto questo.** La categoria con cui l'app si presenta all'auto è
`IOT`, e le due cose che Google mette davanti a tutte per un'app così sono
vedere com'è messo un dispositivo e accenderlo o spegnerlo con un tocco. Non
ce n'era nessuna delle due, ed è il motivo per cui dalla 1.6.4 in poi — la
prima con l'auto dentro — le revisioni del negozio non passavano più.

Dentro casa non cambia niente: la plancia, il ponte e il cruscotto sono quelli
della 1.6.5.

## 1.6.5

**Un numero solo.** Da qui in avanti l'add-on in casa e l'app sul telefono
dicono la stessa cosa: fino a ieri la casa leggeva 1.6.4.4 e il negozio 1.6.4.2,
e due numeri per la stessa versione sono due versioni per chi li guarda.

**Gli aiutanti non sono dispositivi non connessi.** «68 dispositivi non
connessi», e non erano dispositivi: erano automazioni, contatori, scene,
script, timer e le caselle `input_*`, che un dispositivo da andare a premere
non ce l'hanno. La regola c'era già ma valeva solo dove Home Assistant manda le
mappe dei registri; dove non le manda — o per un'entità che a nessun
dispositivo appartiene — rientravano tutti. Adesso è scritta una volta sola e
vale nella tessera, nella sezione e nel cruscotto dell'installatore.

**L'Agenda su iPhone si riempie appena riapri.** «Ogni volta che apro HA il
widget agenda non carica gli eventi; devo cliccare sul widget e fare apri
selezione, e appena richiudo mi fa lo stesso difetto.» Non era il calendario.
Quando l'app va in secondo piano, iOS sospende la pagina e la richiesta che era
per aria muore senza rispondere e senza rompere: la scheda restava «in attesa»
di una risposta che non sarebbe mai arrivata, e da lì in poi nessun disegno
chiedeva più niente. Adesso una richiesta persa scade da sé dopo mezzo minuto, e
al rientro in primo piano si libera subito — l'agenda è già lì. Vale anche per
le liste ToDo, che avevano lo stesso identico difetto.

**La porta del frigo cambia e la card se ne accorge.** «Lo stato della marcia
funziona e cambia, quello delle porte no.» La lettura della porta era giusta —
riaprendo la pagina la pastiglia c'era — ma la scheda non si rifaceva mai.
Quali entità facciano ridisegnare le card degli elettrodomestici era scritto in
un elenco a parte, e quell'elenco aveva dentro l'interruttore, lo stato, la
potenza e i contatori dell'energia: non la porta, non le temperature, non il
tempo che manca, non l'anomalia, e nemmeno le letture, i comandi e le voci
scelte in «Cosa accende la card». Adesso è uno solo e sta accanto alle caselle
che lo compongono.

**Aggiornamenti pendenti, e si vedono in cima.** La tessera compare solo quando
c'è qualcosa da fare, ma si chiamava col nome di una sezione: adesso dice
«Aggiornamenti pendenti», e la stessa notizia ha la sua pastiglia nella barra
sotto il meteo — in fondo alle notizie, perché un aggiornamento si fa con
calma. Toccandola si vede cosa aspetta. Si spegne dalla sua spunta in
«Barra sotto il meteo», come tutte le altre.

## 1.6.4.4

**I due euro della scheda del dispositivo adesso si parlano.** In alto il costo
del mese, sotto il conto delle fasce, e non si trovavano: sulla wallbox 34,69 €
contro 12,58 €. Nessuno dei due era un errore di somma — erano due conti
diversi detti con la stessa parola. In alto tutto il consumo al **prezzo medio**
delle fasce, pesato sulle ore della settimana; sotto solo i kilowattora presi
davvero dalla rete, ai prezzi delle fasce vere, **ora per ora**. Su una
macchina che carica di notte la stima sbagliava del sessanta per cento.

Adesso, quando le ore si conoscono — è il blocco delle fasce che le chiede — la
scheda usa quelle: quanto è costato alla rete e quanto ha risparmiato il sole,
ciascuno al prezzo dell'ora in cui è successo. Il totale in cima è la somma
delle due tessere sotto, non un terzo conto. Chi le fasce non le ha continua a
leggere la stima di prima, che resta l'unica cosa vera che si possa dire senza
sapere le ore.

## 1.6.4.3

**L'auto mappata che la pagina non mostrava.** In configurazione la vettura
c'era — «attiva, 13 entità mappate» — e la pagina dell'auto era vuota:
batteria a zero, autonomia e odometro a «—». Si vedevano solo tensione e
temperatura della colonnina, ed è quello che ha spiegato il resto. La pagina
non legge i profili: legge una mappa sola, e ogni vettura ne tiene la sua
copia. Le due si allineavano soltanto salvando un veicolo o premendo «Usa»;
riaprendo la plancia nessuno riapplicava niente, e lì restavano le caselle
della colonnina — che sono di casa e nessuno cancella. Adesso l'auto in uso
torna al suo posto anche all'avvio, e con una vettura sola quello che avevi
mappato altrove viene adottato invece che perso.

**Le fasce del dispositivo al primo colpo.** Sceglievi il boiler e il riquadro
non compariva; bisognava passare da un altro apparecchio e tornare indietro.
La scheda, appena toccata la linguetta, non è ancora aperta: il blocco non si
disegnava e buttava anche il conto appena fatto. Adesso il conto resta, e dopo
il tocco si riprova finché la scheda c'è.

**I nomi nelle card dei Varchi.** Su una riga sola, con «NON RISPONDE»
accanto, di un nome vero restavano sei lettere. Vanno su due righe, e la
pastiglia dello stato va a capo anche lei.

**La card dei sensori della stanza** porta il nome della stanza quando la
sonda è una sola: il nome della sonda serve a distinguerne tre, non a
ribattezzare il Salone.

## 1.6.4.2

**Il negozio rifiutava il pacchetto.** Costruito bene, firmato bene, e il Play
Console lo rimandava indietro: nel manifesto c'erano dichiarate insieme due
cose che si somigliano solo nel nome. Android **Auto** è l'app che gira sul
telefono e in macchina ci arriva proiettata — è quello che GdAHome fa; Android
**Automotive** è il sistema che sta dentro l'auto. Google non lascia dichiarare
tutte e due, e ha ragione: sono due prodotti diversi. Ne resta una, quella
vera.

E le «Novità» che il negozio mostra a chi installa l'app parlavano ancora della
1.6.2: adesso raccontano la macchina.

In casa non cambia niente.

## 1.6.4.1

**L'app della 1.6.4 non è mai uscita.** Il pacchetto per il telefono non si
costruiva: il pezzo nuovo che porta GdAHome in macchina si metteva in ascolto
della sessione dell'auto sovrascrivendo un metodo che in quella libreria non
esiste, e la costruzione si fermava lì — con l'etichetta già messa e il
negozio già aperto a mano. In casa non cambia niente, la 1.6.4 dell'add-on è
quella giusta: cambia che adesso c'è anche l'app.

**E la rete che mancava.** Le prove guardavano il Dart — `flutter analyze`,
`flutter test` — e il codice nativo di Android non lo costruiva nessuno fino
al rilascio. Adesso a ogni modifica il pacchetto per Android si costruisce per
davvero: un errore come quello si vede subito, non dentro una versione già
etichettata.

## 1.6.4

**GdAHome sale in macchina.** Android Auto mostra i suoi modelli — un pannello,
una lista, una griglia — e li disegna lui col carattere e i colori dell'auto:
non c'è la plancia, c'è il poco che si guarda guidando. Quanto tira la casa e
quanto fa il sole, chi è rientrato, e i tasti delle azioni rapide.

I numeri non li rifà nessuno: sono le stesse righe che la finestra
dell'Energia mostra in casa, con dentro la conversione da kW e la parola nella
lingua di chi guarda. Il servizio in auto con la casa non parla — due posti che
sanno entrare in casa sono uno di troppo: la plancia lascia al telefono una
fotografia, e l'auto legge quella. Se il telefono non ne ha ancora mandata una,
in macchina si legge che non è arrivata: mai un numero inventato al posto di
uno vero.

E i tasti premono davvero, **anche a schermo spento**. Premuto in macchina, il
comando lo esegue l'app senza che nulla compaia in mano. Non tutto può partire
da solo, e quello che non può lo dice il tasto: un'azione con una conferma
vuole qualcuno che guardi, un menu vuole un dito che sceglie, e una serratura
non si comanda su uno stato di mezz'ora fa. Col lucchetto acceso non parte
niente senza aprire l'app, che è il senso del lucchetto.

**Da app la casa chiedeva due volte i codici.** «Su Home Assistant funziona, da
app mi richiede codici sia installatore che gestore.» Fra tutti i comandi che
l'app fa al ponte, uno solo non guardava la chiave che l'app gli stava già
passando: quello che chiede lo stato del quadro. Bastava quello per rifare la
domanda a chi aveva già risposto.

**Il radar diceva «Zoom Level Not Supported» sopra un indirizzo scritto a
mano.** L'ingrandimento della pioggia ha un tetto, diverso da servizio a
servizio, e per un indirizzo battuto a mano non lo guardava nessuno. Adesso lo
guarda — e anche il tasto «Prova», che provava a un ingrandimento che poi non
si usava e quindi rispondeva su una cosa diversa da quella che si vedeva.

**Sessantotto dispositivi non connessi che erano uno.** La tessera contava
anche gli aiutanti — i numeri e gli interruttori che uno si crea in Home
Assistant — e quelli un dispositivo non ce l'hanno: non sono un dispositivo
che non risponde. Su una casa vera: da 68 a 1. E la finestra ha smesso di
stampare la maniglia del dispositivo, che è roba da scheda, non da pagina.

**Il tasto del feed manuale non compariva.** Un pulsante che nessuno ha mai
premuto sta su `unknown`, e chi disegnava lo prendeva per rotto e lo
nascondeva — per sempre, perché finché non si preme non cambia stato. E un
menu a tendina disegnava un tasto che non faceva niente: adesso apre le voci e
se ne sceglie una.

**Le telecamere si tolgono da Sicurezza senza perdere l'allarme.** Chi non ne
ha una poteva solo spegnere Sicurezza intera, e perdere anche i varchi e
l'antifurto, che con le telecamere non c'entrano. Adesso c'è un interruttore
sotto le telecamere, e spegnerlo non cancella niente: si riaccende e tornano
dov'erano.

**Prima di inserire l'allarme, la plancia dice cosa è ancora aperto.** Si
inseriva e poi si scopriva la finestra del bagno dal telefono, da fuori.

**«Si vede in Home» adesso è scritto anche dentro la scheda del MiniPC.**
L'interruttore c'era, in Configurazione → Widget, e non lo trovava nessuno: è
lo stesso, scritto dove uno lo cerca.

**Nel flusso dell'Energia le linee passavano sopra le bolle degli altri
carichi.** Sul telefono, dal quinto carico in poi, le file diventano due e
stavano incolonnate: la linea verso una bolla di sotto attraversava quella di
sopra, e sembrava che il boiler fosse attaccato alla lavatrice. Adesso le file
si sfalsano come i mattoni di un muro e ogni linea scende nel suo varco. Nello
stesso giro la seconda fila è salita di sessantasette punti: i suoi numeri
finivano sotto la barra dell'app, e per leggerli bisognava scorrere senza
sapere che ci fosse qualcosa da scorrere.

**La mappa della rete Zigbee, su una casa vera, non si leggeva.** «La mappa
dopo vari tentativi si è caricata ma non si vede nulla e non si può né fare
zoom né niente.» Erano due cose, e tutte e due si vedono solo misurando.

Il disegno aveva due cerchi di misura fissa, tarati su una dozzina di
apparecchi: su un cerchio di centottantacinque pixel ci stanno milleduecento
pixel di circonferenza, e quarantacinque ripetitori larghi cinquantaquattro ne
vogliono duemilaquattrocento. Contate: centoventitré coppie di anelli uno sopra
l'altro e sessantanove coppie di scritte accavallate. Adesso il raggio lo detta
la rete — a ognuno spetta il pezzo di cerchio che il suo nome occupa — e su
ottanta apparecchi le coppie sovrapposte sono zero. Una casa piccola ha la
mappa di sempre: sotto il minimo non si scende.

E nell'app la figura non si poteva ingrandire perché stava dentro una lista,
che il dito se lo prende lei, e col margine di spostamento a zero — il valore
di serie — anche ingrandendo non c'era niente da portare al centro. Adesso si
tocca e si apre in una pagina sua: si ingrandisce con le dita o con i tasti, si
sposta dove si vuole, e un tasto la rimette intera.

**E la rete si legge anche a righe, che su un telefono è la cosa che serve.**
Sotto la mappa c'è «Chi regge chi»: l'antenna, ogni ripetitore, cosa gli sta
appeso e quanto tiene il filo — buono, discreto, debole. Un disegno grande due
metri di schermo si scorre male; un elenco lo scorre chiunque. Lo conta lo
stesso modulo che disegna la mappa, quindi le due cose non possono dire cose
diverse.

**Togliendo un dispositivo dalla rete usciva «la rete ha accettato l'ordine ma
quel dispositivo è ancora lì» — e invece stava andando via.** Un ordine Zigbee
viaggia via radio: il coordinatore lo manda, l'apparecchio se ne va, e l'elenco
si riscrive dopo. Si rileggeva nell'istante in cui l'ordine partiva, quindi lo
si trovava ancora lì quasi sempre. Adesso si guarda per dodici secondi, e solo
se dopo c'è ancora si dice — dicendo anche cosa fare, perché quasi sempre è un
apparecchio che dorme e l'ordine di uscire non lo sente finché non si sveglia.

**Negli aggiornamenti mancava proprio la nostra icona.** Nel cruscotto Duck
DNS, Git pull e Home Assistant Core avevano il loro marchio e GdAHome una «G».
Il modo in cui l'icona viaggia funziona — la casa la prende dal Supervisor e la
manda col rapporto — ma in un rapporto un'icona ci sta fino a 64 KiB, e la
nostra ne pesava 102: sopra quel peso il ponte non dice «oggi non ce l'ho», dice
«un'icona non ce l'ha», e il quadro se lo segna e non la richiede più. Era
l'unica icona sopra il tetto di tutta la casa. Adesso pesa 28 KiB, sempre 256
per 256, e una prova guarda il file vero perché non succeda di nuovo.

**Il nome di un dispositivo Zigbee adesso arriva anche alla rete.** «Ho
associato dispositivo zigbee… il nome nella sezione zigbee, sia su Home
Assistant che su app, non risulta modificato.» Erano due nomi e se ne scriveva
uno solo: l'etichetta nel registro di Home Assistant. Il `friendly_name` di
Zigbee2MQTT — quello con cui la rete lo chiama nella sua cassetta, nella sua
pagina e in ogni messaggio che manda — non lo sapeva nessuno, e restava
l'indirizzo (`0x0cae5ffffec141a9`). Adesso si scrivono tutti e due, e non ci si
fida del «sì»: si riguarda la cassetta finché il nome nuovo non c'è.

Rinominare, però, non è mettere un'etichetta: il nome della rete è l'indirizzo
della cassetta, e cambiandolo Home Assistant rifà le entità con identificativi
nuovi. La schermata lo dice prima di farlo, con le parole di quello che
succede — e nell'abbinamento lo dice al momento giusto, quando il dispositivo è
appena entrato e non lo usa ancora nessuno.

**E su Zigbee2MQTT la riga dell'elenco porta il suo dispositivo di Home
Assistant.** Lo riempiva solo ZHA: su una casa Zigbee2MQTT, nella scheda di un
dispositivo, «rinominalo» e «mettilo nella plancia» non avevano su cosa
lavorare — non hanno mai funzionato. Il filo c'era già ed è l'indirizzo: si
incrocia col registro dei dispositivi, che il ponte legge una volta e si
ricorda per mezzo minuto.

**E «non risponde» non si dice più di una riga che punta a un'entità che non
c'è.** Nella Presenza, un rilevatore che Home Assistant non ha affatto —
un'entità cambiata sotto i piedi, un dispositivo tolto e rimesso — diceva «Non
risponde», che manda a guardare la batteria e il segnale di una cosa che non
esiste. Adesso dice «Non c'è in Home Assistant»: sono due guasti diversi e si
riparano in due posti diversi, uno col dispositivo in mano e l'altro nella
scheda della configurazione.

**Un avviso finito nel gruppo Allagamenti non diventa più una sonda bagnata.**
La tessera leggeva tutto quello che c'era in quella lista allo stesso modo —
acceso vuol dire bagnato — e un antifurto inserito faceva dire alla casa «C'è
acqua». Adesso nella tessera è una sonda chi dichiara umidità o chi non
dichiara niente (il sensore fatto in casa resta); chi dichiara di essere
un'altra cosa — `safety`, `problem`, `motion` — resta nella configurazione ma
fuori dal conto. La regola del rilevamento automatico non cambia: quella è
stretta apposta.

**E nella scheda degli Allagamenti si vede quale voce non è una sonda.** «Non
c'è nessuna entità allarme, sono 5 i sensori configurati, questo 6 non esiste»:
il sesto stava nella lista — ce l'aveva messo la scheda degli avvisi, col nome
scritto a mano — ma non era una sonda, e la tessera lo leggeva come legge tutti
(acceso vuol dire bagnato). Toglierlo d'ufficio sarebbe peggio, perché c'è chi
in quella lista mette un sensore fatto in casa che la classe non la dichiara:
adesso la riga lo dice, accanto al cestino che la toglie.

**La finestra di una tessera ci sta dentro la sua card.** «Aggiusta i margini
del popup allagamenti, non entra all'interno tutto»: negli Allagamenti
«Asciutto» finiva oltre il bordo destro e il titoletto «LO STATO» spariva a
sinistra. Non era degli allagamenti — sul telefono sbordavano anche il fumo e
le tapparelle, e tutte e sei le finestre avevano dieci pixel di margine invece
dei quindici del loro foglio. I nomi lunghi, nelle righe, non si tagliano più a
metà di una lettera: vanno a capo.

## 1.6.3

**Energia: «Costo Reale» e il riquadro sotto dicevano due cifre per la stessa
spesa.** In Panoramica il costo era stimato da una media, mentre «Come si
divide il costo reale» lo faceva ora per ora con le fasce — due conti diversi
sullo stesso consumo, e chi guardava la schermata vedeva due numeri e non
sapeva quale credere. Adesso il numero è uno: quello a fasce, quando le fasce
ci sono. Sopra e sotto si legge la stessa cifra, e il risparmio si conta da
quella.

**La «Gestione installatori» si chiama Cruscotto GdAHome.** Nella barra
laterale di Home Assistant, nel titolo della scheda e in cima alla pagina.

**Il riquadro «Il servizio» si legge a colpo d'occhio.** Erano due paragrafi
in grassetto e cinque caselle stirate per tutta la larghezza, col numero in
alto a sinistra e mezzo riquadro vuoto accanto. Adesso ogni macchina — il
quadro, il tramite — ha la sua testa, con il suo disegno e la pastiglia che
dice come sta; i conti sono mattonelle larghe quanto serve; e gli interruttori
del tramite sono pastiglie con la spia, una per uno.

**E adesso dice quando il quadro ha smesso di aggiornarsi da sé.** Quel
segnale arrivava già — sei giri a vuoto di fila, e `/salute` lo dice — e la
pagina lo buttava via. È la cosa per cui quel riquadro esiste, perché un
quadro fermo non lo scopre nessun altro: si legge nella pastiglia, che diventa
ambra, e sotto da quanto è fermo e perché.

**La scheda di una casa si apre accanto all'elenco, non sopra.** «Case a
sinistra e se clicco mi apre il dettaglio affianco, non il popup: non mi piace
il popup.»

Il foglio che sale dal basso è giusto sul telefono, dove non c'è spazio per
due cose insieme. Su uno schermo largo si pagava due volte: copriva l'elenco da
cui eri appena partito — con un velo sfocato sopra — e per passare alla casa
dopo toccava chiudere, ritrovare il punto, riaprire. Da quattordici pollici in
su le due pagine del quadro diventano elenco a sinistra e scheda accanto, con
la casa aperta riconoscibile dal bordo, e l'elenco che resta fermo mentre si
legge. Sotto quella misura non cambia niente: telefono e tablet in verticale
restano col foglio che sale, identico a prima.

Nel cruscotto dell'installatore l'elenco diventa un elenco vero: una riga per
impianto, il nome e lo stato sulla stessa linea. Alte com'erano nella griglia a
due colonne, otto impianti riempivano due schermi.

**E i margini tornano in squadra.** Tre disallineamenti, trovati misurando e
non guardando: la colonna dell'elenco cominciava cinque pixel prima di tutto il
resto; dentro la scheda i titoli stavano quattro pixel più a destra delle carte
che intitolano — questo c'era da sempre, e col foglio largo quanto un telefono
non lo notava nessuno; e il titolo della raccolta era finito attaccato alla
carta sopra. Corretti tutti e tre, in tutte e due le pagine, e il quarto anche
sul telefono.

## 1.6.2

**Aggiorna l'add-on e l'app insieme.** Questa versione cambia il modo in cui
un telefono si abbina, e i due pezzi devono parlare la stessa lingua.

- **Abbinare un telefono nuovo** vuole l'add-on e l'app di questa versione.
  I telefoni già abbinati continuano a funzionare come prima, senza fare
  niente.
- **La console di GdAHome la apre chi amministra Home Assistant.** Gli altri
  utenti di casa continuano a vedere e usare la plancia; non ne cambiano la
  configurazione e non fanno codici di abbinamento.
- **Un telefono intestato a chi non amministra** usa la casa — luci, clima,
  tapparelle, telecamere, scene — ma non le impostazioni di Home Assistant.
- **L'add-on si aggiorna dalle versioni pubblicate**, e mai a una più vecchia
  di quella che ha.
- **Il logo di chi ti ha fatto l'impianto** si carica come PNG, JPEG o WebP.

## 1.6.1

**Zigbee: si vede chi c'è già in rete, e la mappa.** «Voglio vedere elenco
completo dei dispositivi e poterli eliminare e eventualmente associare
dispositivi già esistenti nella plancia. Crea inoltre la possibilità di
mostrare la mappa di collegamento.»

Sotto i tasti dell'abbinamento adesso c'è l'elenco di chi c'è già, con marca,
modello e la pila per chi va a batteria. Da ogni riga si apre la sua scheda: si
rinomina, si manda nella plancia, si toglie dalla rete — e prima di togliere si
dice **la parte che costa**, cioè che per rimetterlo lo si riabbina da qui. Di
un ripetitore si dice anche che tiene su la rete per gli altri.

«Guarda la rete» apre la **mappa**: al centro l'antenna, intorno i ripetitori,
fuori chi sta in fondo a un ramo — che è la forma che una rete Zigbee _ha_, non
una disposizione scelta. Lo spessore e il tratteggio dicono quanto è buono ogni
collegamento, e chi non parla con nessuno sta in fondo con scritto perché. I
pallini sono i disegni veri del catalogo: il disegno dice _cos'è_
quell'apparecchio, l'anello colorato _che mestiere fa_ nella rete.

**Sul telefono la mappa usciva vuota.** Gli anelli, i fili e i nomi c'erano, e
dentro ogni anello niente: proprio le icone dei dispositivi. Erano un `<svg>`
dentro l'altro — un modo valido, che nel browser si vede — e `flutter_svg`
quelli li salta. Nessuna prova se ne era accorta perché guardavano tutte il
_testo_ della figura, e il testo era giusto: si è visto fotografando la
schermata.

**La plancia si mangiava un core intero, ferma.** La segnalazione diceva «la
torre 3d va a scatti quando si clicca»: non era la torre e non era il clic —
ogni pagina, con nessuno che la tocca, stava al cento per cento di un core, per
sempre. Il clic si notava soltanto perché è il momento in cui uno si aspetta
una risposta.

Erano tre cose: la sfocatura da cento pixel delle due macchie di sfondo,
rifatta in continuazione; il loro movimento, che obbliga a ricomporre tutto
quello che ci sta sopra; e i pallini che pulsano, che respirando scrivevano un
valore nuovo a ogni fotogramma. Adesso le macchie sono una sfumatura e stanno
ferme, e i pallini lampeggiano invece di respirare. A pagina aperta e senza
toccare niente: **Home 4%, MiniPC 4%, Energia 1%**.

Si vede cambiare due cose: lo sfondo non scorre più, e i pallini non crescono
più — cambia solo quanto sono accesi.

## 1.6.0.6

**I dispositivi non connessi si contano per dispositivo, non per entità.** «Non
devi mettere le entità ma i dispositivi non connessi, così come li mostri nel
cruscotto installatore.»

Nell'elenco finivano «Asciugatrice Child lock», «Boiler Child lock»,
«Condizionatori Child lock»: quattro elettrodomestici che rispondono benissimo,
di ognuno dei quali tace una sola entità — quella serratura bambini che
l'integrazione pubblica sempre e che è `unavailable` quando la macchina non sta
lavorando. Cioè l'avviso diceva il vero su cose che non interessano, che è il
modo esatto in cui un avviso si impara a ignorare.

Nel cruscotto dell'installatore quei `child_lock` non compaiono, perché il
ponte la regola giusta ce l'ha da sempre: si raggruppa per dispositivo, e un
dispositivo è giù **solo se tacciono tutte le sue entità**. Adesso la plancia fa
la stessa, non una somigliante. Le entità che parlano si guardano in tutta la
casa e non solo fra quelle mappate qui: se di un'asciugatrice è configurata la
sola serratura bambini, a dire che la macchina sta bene sono le altre. Il
cestino mette da parte tutte le entità di quel dispositivo in un colpo, e quello
che si scrive restano entità — così le voci già messe da parte continuano a
valere.

**La scheda si chiama «Dispositivi non connessi»**, come la tessera in Home.

**Le fasce nel dettaglio del dispositivo tornano quando si apre ANALISI.** «Si
vedono nella parte panoramica ma dentro analisi quando seleziono i dispositivi
non le vedo.» Il blocco si toglie quando la scheda non si vede — un conto a ore
chiesto per una scheda che nessuno guarda è carico sul Recorder regalato — e a
rimetterlo doveva essere il click sulla linguetta. Quel click si ascoltava su
`#ed-tab-disp`, che in questa plancia non esiste: le linguette di Energia sono
`ed-tab-pan` e `ed-tab-ana`. Così il blocco tornava solo cambiando apparecchio
nella tendina, cioè il gesto che non si fa quando l'apparecchio è già scelto.

**Nel MiniPC, sotto «Macchine e container», si leggeva «server» al posto
dell'icona.** Dalla 1.6.0 quel campo è il nome di un disegno del catalogo e non
un'emoji; chi disegna ha continuato a stamparlo com'era, e un nome stampato è
una parola.

## 1.6.0.5

Una correzione sola, e un numero nuovo perché la 1.6.0.4 era già arrivata
nelle case senza di lei.

**La pagina Musica sta dentro lo schermo di un telefono.** «Si riesce ad
impaginare o per telefono o per tablet? perché oltre che sborda, non scorre
per andare a lato.»

Erano due guasti. Il primo si vedeva nella tendina: etichetta e tendina
stavano affiancate per forza, e quei nomi non li sceglie nessuno qui — li
manda l'integrazione, e SmartThings scrive «Formato di ingresso del
segnale». Su un telefono l'etichetta si impilava su tre righe e alla tendina
restavano cento pixel: dentro si leggeva «No input co», e il resto non si
poteva andare a prendere, perché una tendina non si scorre di lato. Adesso
quando affiancate non ci stanno la tendina va a capo e si prende la riga
intera.

Il secondo era il «sborda», e stava più a monte: la colonna del testo della
card era una griglia senza colonne dichiarate, e una griglia così se ne fa
una larga quanto il figlio più largo. Su uno schermo da 320 px quella colonna
veniva 220 dove ce n'erano 162, e la card taglia quello che le esce perché le
serve per il fondale sfocato della copertina: il di più spariva, senza modo
di riprenderselo.

## 1.6.0.4

**Una casa senza pannelli non legge più numeri finti (#82).** «Uno switch che
tolga completamente la gestione energetica casa con fotovoltaico, pulendo da
info errate la pagina energia.»

Senza impianto la pagina Energia mostrava lo stesso «Produzione FV 0,0 kWh» —
che non è produzione zero, è che i pannelli non ci sono — e «Autosufficienza
100 %», che è il numero sbagliato vero: viene da `(consumo − prelievo) /
consumo`, e con il prelievo a `0` perché nemmeno il contatore di rete è
configurato, una casa che prende tutto dalla rete leggeva di essere
autosufficiente. Il consumo, l'unica cosa che quella casa misura davvero, si
perdeva in mezzo ai due numeri finti.

Sono due domande e non una: **il 100 % è sbagliato anche in una casa che i
pannelli ce li ha**, se le manca il contatore di rete, perché quel conto vuole
tutte e due le misure. Adesso la produzione sparisce dove i pannelli non ci
sono, e l'autosufficienza dove non si può dire — spenta o accesa che sia la
spunta.

Di solito non c'è niente da chiedere: senza nemmeno un'entità di produzione la
risposta la sa già la configurazione. La spunta **«Impianto fotovoltaico»**, in
cima al riquadro ☀️ Fotovoltaico, serve a chi i pannelli ce li ha e questa
pagina non la vuole. Spegnendola vanno via anche il sole dalla riga del mese,
la linea «Produzione» dal grafico giornaliero e quattro delle cinque caselle
dei soldi — «Senza FV» è esattamente quello che si paga, il risparmio è zero
per definizione, l'immesso non esiste e la CO₂ evitata nemmeno. Restano
consumo, costo reale e fasce orarie. Le entità scritte in configurazione non si
toccano: chi rimette la spunta le ritrova dov'erano.

**Una scheda «Scollegati» nel config, con un cestino.** La tessera
«Dispositivi non connessi» compare in Home quando qualcosa smette di
rispondere, e finché resta muta va bene così. Il guaio è quando dice il vero su
una cosa che non interessa — un'integrazione tolta che lascia l'entità scritta,
la presa dell'albero di Natale a gennaio — perché allora l'avviso si impara a
ignorare, e un avviso che si ignora è peggio di nessun avviso.

Adesso quell'elenco si apre anche in configurazione, sotto **Macchine e rete**,
con accanto a ogni riga un cestino. Le righe le mette la plancia: non c'è
niente da aggiungere. Il cestino chiede conferma e poi toglie quel dispositivo
dall'avviso **per sempre** — le righe tolte restano scritte in fondo alla
scheda, senza cestino, e dicono se in casa quell'entità esiste ancora: un
dispositivo silenziato e una configurazione rimasta indietro sono due cose
diverse. L'elenco è uno solo: la scheda e la tessera leggono la stessa regola.

**La ricerca nel config sa anche dove si scrive.** «La casella c'è ma manca nel
config dove inserire l'entità.» La casella c'era davvero, ed erano due cose
insieme.

La ricerca camminava solo sui valori **già salvati**, e una casella vuota non
ha valore: chi cercava «ventola» prima di averci scritto qualcosa si sentiva
rispondere «Nessuna configurazione contiene questa parola», che si legge in un
modo solo. Adesso i risultati sono due gruppi: quello che è scritto, e sotto
**«Dove si configura»**, le caselle — che esistono anche da vuote. Il tocco
apre la scheda, la maschera giusta e accende la riga, che è l'unico modo di
dire «è questa» a chi ha davanti venti caselle uguali.

E il salto portava nel posto sbagliato: le entità mappate a mano finivano tutte
attribuite al **MiniPC**, perché stanno in un cassetto solo. Chi cercava dove
mettere la ventola atterrava in una scheda dove di ventole non se ne parla, e
concludeva — giustamente — che quella casella non esiste.

**Le entità di Energia sparivano appena scritte.** Trovato inseguendo la
ventola. Alla fine della procedura guidata tutto quello che il rilevamento
aveva trovato veniva scritto in un colpo solo, e un attimo dopo di ⚡ Energia
non restava niente: delle sei mappature ne sopravvivevano due, e le quattro di
Energia sparivano con il modello ancora vuoto. Nemmeno il ricaricamento
rimediava. Adesso quello che arriva mappato a mano entra nel modello **prima**
che la plancia lo riproietti, e svuotare un campo continua a svuotarlo.

**Il tasto della ventola dell'inverter manda un ordine vero.** Mandava a Home
Assistant il nome della casella invece dell'entità mappata, e non succedeva
niente. La potenza si vedeva — quella si legge, e leggere funzionava — e il
tasto no: è il modo più confondente di essere rotti. L'entità si scrive in
**Energia → IMPOSTAZIONI → 🌡️ Temperature e raffreddamento → «Interruttore
ventola»**.

**L'ora di una fascia oraria cambiata torna a quella di prima.** «Nella
selezione delle fasce orarie se cambio ora non salva, ritorna di nuovo a quella
impostata per default.» Le fasce scrivevano i minuti e rileggevano le ore: la
funzione non sapeva rileggere quello che scriveva, e alla riapertura ricadeva
sull'ora di fabbrica. Un'ora diversa da quelle di serie **non era mai
sopravvissuta a una riapertura**: sembrava a posto solo finché le ore erano
ancora quelle di default, perché il ripiego indovinava giusto.

**Le fasce dentro il dettaglio del dispositivo (#111).** «Mi aggiungi anche nel
dispositivo le fasce per capire quanto quel dispositivo assorbe di più e in
quale fascia.» Nella finestra di un apparecchio, sotto i costi, adesso c'è
quanto ha preso in ognuna delle tre fasce e quanto è costato. I kWh li conta
tutti; **gli euro contano solo quello che è venuto dalla rete**, ora per ora,
perché il sole a nessuna ora ha un prezzo.

**La rete Zigbee si apre davvero, e il rifiuto non è più colpa dell'add-on.**
«No perché non mi fa aprire la rete.» Erano due cose. La prima: quando Home
Assistant rifiutava il comando, la plancia diceva «GdAHome in casa è più
vecchio dell'app, aggiorna l'add-on» — e mandava ad aggiornare una cosa che era
già aggiornata. Adesso il messaggio riporta le parole di Home Assistant e dice
di controllare che ZHA o Zigbee2MQTT siano accesi e l'antenna collegata.

La seconda: con ZHA la rete **non si apriva**. Si chiedeva prima per una via
interna che Home Assistant ha riscritto, e solo dopo col servizio `zha.permit`,
che è l'API pubblica e non è mai cambiata. Adesso si prova prima quella.

**Un veicolo è un'auto o una moto, e la scheda lo chiede (#75).** «Molti di noi
smanettoni hanno anche una moto connessa, sarebbe carino avere una sezione
MOTO.» Nella scheda dei Veicoli c'è la scelta **Auto / Moto**, sopra il motore
e indipendente da lui: una moto può essere elettrica, a benzina o ibrida come
un'auto. Scegliendo Moto la card prende il disegno della moto, il titolo della
pagina lo dice, e le quattro caselle che una moto non ha — portiere, finestrini,
bagagliaio, cofano — spariscono dalla configurazione. Chi non tocca niente non
vede cambiare niente: vuoto vuol dire auto.

**La linguetta «Installatori» della gestione diceva 1 a chi ne ha due.** Il
numero non era sbagliato, era un altro numero: contava gli installatori **al
limite**. Ma una pastiglia appoggiata alla parola «Installatori» si legge in un
modo solo, e quel conto quella schermata lo dice già due volte. Adesso la
linguetta di una raccolta non porta pastiglia, come «Impianti» nel cruscotto.

**Il dispositivo che entra nella rete Zigbee viene annunciato.** «Il pairing
lo fa partire l'app, ma poi non vede che lo ha trovato»: la rete si apriva,
il conto alla rovescia scorreva, il dispositivo entrava davvero in
Zigbee2MQTT — e la schermata restava su «Sto ascoltando la casa» fino alla
fine.

Non era ne' Zigbee2MQTT ne' un ritardo: **non e' mai stato annunciato
niente**, a nessuno, in nessuna casa, nemmeno con ZHA. Gli eventi del bus
Home Assistant li manda in una busta — fuori che evento e', dentro `data` i
suoi dati:

```
{ event_type: "device_registry_updated",
  data: { action: "create", device_id: "..." } }
```

`eUnoNuovo` leggeva `evento.action` e `evento.device_id`, cioe' **fuori dalla
busta**: sempre `undefined`, sempre «no». Lo stesso abbonamento in
`spegnimento.js` la busta la apre da sempre (`const dati = evento?.data`):
erano due letture della stessa cosa, e una sola era giusta.

Le prove non se ne sono accorte perche' la casa finta consegnava i dati nudi
— la forma comoda, quella che si aspettava il codice — invece della busta
vera. E' la **terza** volta in tre giorni: la casa finta che consegnava i
messaggi MQTT ignorando i caratteri jolly, il ponte finto dell'app che
rispondeva `z2m`, e adesso questa. Un finto piu' accomodante dell'originale
non prova niente, e due errori che si danno ragione a vicenda passano
qualunque corsa verde.

Adesso la casa finta imbusta come Home Assistant, e la forma nuda **non passa
piu'**: era il travestimento del guasto, e accettarla vorrebbe dire lasciare
la porta aperta al prossimo. Col codice di prima sei prove diventano rosse.

**Una telecamera che si vede solo quando in casa non c'è nessuno (#81).**
«Tipo io ne ho una interna ma vorrei si potesse vedere solo se a casa non
c'è nessuno per una questione di privacy.»

Nella scheda Sicurezza, sotto le telecamere, c'è una spunta per telecamera.
Spuntata, quella telecamera si vede soltanto a casa vuota: mentre qualcuno è
in casa sparisce dalla pagina Sicurezza, dalla stanza in cui è stata messa e
dal giro dei fotogrammi — **il fotogramma non viene nemmeno scaricato**, che
su una telecamera interna è la differenza fra nasconderla e coprirla con un
foglio. Chi rientra la fa sparire subito, non al prossimo cambio pagina: è
la stessa presenza che già fa ridisegnare la plancia.

Chi c'è in casa lo dicono le persone della sezione Persone: `home` vuol dire
dentro, tutto il resto — `not_home`, una zona col nome, l'ufficio — vuol
dire fuori. E se non si sa (nessuna persona configurata, o nessuna delle
loro entità che risponde) **la telecamera resta nascosta**. Fra i due
sbagli possibili — una telecamera nascosta a chi poteva vederla, e una
telecamera accesa in salotto mentre qualcuno ci passa davanti — il primo si
scopre subito e si rimedia con una spunta, il secondo non lo scopri mai.
Per questo la spunta si offre solo dove almeno una persona c'è, e dove non
c'è lo dice invece di far finta di niente.

La scelta viaggia fra i dispositivi, come tutta la configurazione della
casa: se restasse su un telefono, la telecamera nascosta lì resterebbe
accesa sul tablet in cucina — cioè proprio sullo schermo davanti a cui si
passa.

**L'umidità del terreno si vede anche senza elettrovalvole (#80).** «Quella
umidità terreno in realtà già è presente ma se inserisco solo quella entità
non esce nei widget.»

La funzione c'era per intero — il sensore in configurazione, il misuratore
con la banda ideale, la soglia che salta l'irrigazione a terreno bagnato — e
quello che non andava era l'**ordine** in cui si guardavano le cose, nello
stesso modo in due posti. Sia la tessera della Home sia la pagina
Irrigazione uscivano su «nessuna zona» prima di arrivare a leggere il
sensore. Chi ha due sonde nel vaso e nessuna valvola non vedeva niente, e
non aveva modo di capire perché. Adesso il sensore si legge prima del
verdetto: senza zone il misuratore si disegna lo stesso, sopra l'invito ad
aggiungere le zone.

**La mattonella della gestione conta i dispositivi, non le entità.** Diceva
«Entità 2496 · 49 non rispondono» tre centimetri sotto una riga che dice «7
dispositivi non collegati». Non sono in disaccordo — sono 49 entità mute
dentro 7 apparecchi — ma chi legge non ha modo di saperlo, e quei 49 non li
può nemmeno andare a vedere: da una casa viaggiano solo i nomi dei
dispositivi, mai quelli delle entità. Adesso quando qualcosa è giù la
mattonella dice i dispositivi, che è il numero che si può aprire.

**I Varchi si dichiarano, non si autocompilano (#74).** «Sezione varchi
attuale non ha alcuna possibilità di inserire icone. Inoltre è differente
dalle altre sezioni in quanto si autocompila, cosa che avevo detto già di
eliminare, e sotto compaiono ancora quelle che ho eliminato da sopra.»

Tre difetti, ed erano lo stesso difetto: quella scheda non era una scheda,
era un **rilevamento con delle correzioni sopra**. L'elenco lo faceva Home
Assistant — tutto quello che si chiamava «door» o «window» — il cestino non
cancellava ma ESCLUDEVA, e l'escluso restava scritto sotto in «Tolti dai
conti». Di suo, chi abita la casa poteva solo cambiare il nome.

Adesso è come Porte e cancelli, come i Carichi, come tutte le altre: **una
riga per varco**, e dentro la riga le tre cose che un varco ha — l'entità, il
nome, il disegno. La metti tu, e quando la elimini è eliminata. Via «Tolti dai
conti».

**Quello che c'era non si perde.** Alla prima apertura la scheda scrive come
righe esattamente quello che la pagina mostrava un attimo prima: i nomi già
dati, senza quelli già tolti, col disegno che viene dalla classe. E una
finestra nuova non entra più da sola — è il punto di tutto — ma nemmeno si
deve cercare a mano: il tasto in fondo dice quanti contatti Home Assistant ha
trovato che qui dentro non ci sono, e li mette come righe. Una volta sola.

**Dieci disegni nuovi, e niente più emoji di sistema.** «Icone sempre quelle
del catalogo nostro, se non presenti queste creale.» I varchi avevano quattro
emoji scelte dalla classe — porta, finestra, casa diroccata, cartello di
lavori — che cambiano faccia da un telefono all'altro, e la casa diroccata
come portone del garage non la riconosceva nessuno. Adesso ce ne sono tredici
fra cui scegliere, tutti disegnati con la tavolozza degli elettrodomestici:
finestra, porta-finestra, portone, basculante, lucernario, botola,
scorrevole, sbarra, varco generico — più il radar di presenza, che arriva con
loro. Il disegno si vede anche nella pagina Varchi, nella vetrina della
Sicurezza e nella scheda delle aree d'allarme, che leggono lo stesso elenco.

**E adesso sono tutte e quattro la stessa scheda.** Non «la stessa forma»
scritta due volte: proprio lo stesso file. I rilevatori avevano lo stesso
difetto dei varchi — l'elenco lo faceva Home Assistant, il cestino escludeva
invece di cancellare, e sotto c'era «Tolti dai conti» — e adesso hanno la
riga, la pastiglia, la striscia dei disegni e il tasto d'importazione dei
varchi, perché li disegna lo stesso pezzo di codice. Quattro copie della
stessa scheda sarebbero quattro schede che fra sei mesi non si comportano più
alla stessa maniera, che è esattamente come ci siamo arrivati la prima volta.
Anche i due disegni della presenza erano emoji: adesso sono quindici fra cui
scegliere, col radar per chi ha un mmWave.

Le **Batterie** e le **Macchine** hanno la stessa scheda, con le loro due cose
in più: la soglia di casa e le soglie di ricarica da una parte, la scelta
delle integrazioni dall'altra. Le integrazioni spuntate restano e fanno ancora
il loro mestiere — da quali marche si adotta — ma adesso decidono cosa viene
**proposto**, non cosa si vede: quello che si vede è quello che hai scritto.
Le macchine hanno in più la fascia, macchina o pezzo di rete, che prima si
deduceva dalla classe e adesso la scegli tu.

**E dichiarando entra anche quello che il rilevamento non trovava.** Il
rilevamento dei varchi guarda solo i `binary_sensor.*`: un basculante che in
Home Assistant è un `cover.*` non lo trovava, e non c'era modo di metterlo.

**E i due comandi della pastiglia dell'entità stavano male.** Su un campo che
l'etichetta ce l'ha già — cioè ogni riga dichiarata, quindi anche Porte e
cancelli e i Carichi di oggi — il 🗑 Elimina restava da solo su una riga sua e
la ✏️ sbordava dal suo quadrato da 36 pixel. Adesso sono gemelli, sotto la
pastiglia, sulla stessa riga. Nella stessa passata è sparito un difetto più
silenzioso: un entity_id lungo apriva la riga in larghezza invece di
accorciarsi con i puntini, e quello che sbordava veniva tagliato via.

## 1.6.0.3

**La voce «Zigbee» nell'app c'e', in una casa con Zigbee2MQTT.** Era una
parola sola, e stava scritta in due modi.

La riga nuova del registro, dalla casa di chi l'ha segnalato, ha detto in un
colpo cos'era: `la rete Zigbee di questa casa e' Zigbee2MQTT, nella cassetta
«zigbee2mqtt»`. Il ponte la rete la trovava — la trovava dalla 1.6.0 — e
l'app continuava a non disegnare la voce nel menu. Quindi il guasto non era
nel cercare: era in chi ascolta la risposta.

Sul filo il ponte manda `quale: "zigbee2mqtt"` (`Z2M`, in
`ponte/src/zigbee.js`). L'app, nel suo elenco `LaRete`, cercava
l'abbreviazione — `z2m`. Due parole diverse non tornano mai: la risposta
finiva in `LaRete.nessuna`, `siApre` diceva che una rete non c'e', e
`barra.dart` la voce non la metteva. Esattamente lo stesso disegno di una
casa che Zigbee non ce l'ha — che e' il motivo per cui dal di fuori non si
poteva distinguere, ed e' il guasto che la 1.6.0.2 ha reso visibile.

Con ZHA le due parole erano la stessa, `zha` di qua e `zha` di la', e quella
meta' funzionava. E' cosi' che un guasto del genere passa le prove: meta' del
codice e' giusta, e la si prova.

Le due meta' stanno in due linguaggi e nessun compilatore le guarda insieme.
Adesso le guarda una prova: legge l'elenco `LaRete` dal file Dart, lo
confronta con le tre costanti del ponte e cade se una delle tre non torna —
come `marchio.test.js` fa con i numeri di versione. Rimessa la parola
vecchia, la prova diventa rossa; e' stata provata in tutt'e due i versi.

E c'e' un secondo motivo per cui e' passato, che vale la pena scrivere: **le
prove dell'app usavano la stessa parola sbagliata**. Il ponte finto di
`app/test/` rispondeva `z2m`, perche' l'ha scritto chi ha scritto anche
l'elenco. Un ponte finto che parla la lingua inventata da chi lo interroga
non prova niente — e' lo stesso sbaglio della casa finta che consegnava i
messaggi MQTT a chiunque, «piu' generosa di un broker vero», scoperto due
versioni fa. Adesso il ponte finto dice `zigbee2mqtt`, che e' quello che dice
il ponte vero.

**E nella stanza esce l'icona dell'azione rapida, e la finestra si intitola
come la riga.** Il nome era arrivato, il resto no.

L'icona, perche' qui passava soltanto un **glifo** — qualcosa fuori
dall'ASCII — e l'editor delle Azioni rapide di serie ci mette un token del
catalogo, `mdi:qualcosa`. Buttato quello, la riga si prendeva il segno che
sa dedurre dal dominio: su un `select`, la lavagnetta. La regola aveva la
sua ragione, ed era vera quando e' stata scritta: quella riga era testo, e
un token stampato com'e' sarebbe stata la scritta «mdi:tune» sopra il nome.
Adesso il segno lo mette `iconGlyphHtml`, che la differenza fra un glifo e
un token la sa ed e' nata per questo. La terza forma continua a non passare
— su qualche riga `icon` e' la CHIAVE di un disegno del catalogo,
«washer» — perche' quella a video sarebbe davvero la parola «washer».

Il titolo, perche' la finestra delle voci e' **la stessa** che apre il tasto
delle Azioni rapide nella Home, e di la' le arriva l'azione: nome scelto,
icona scelta. Da qui non le arrivava niente, e ripiegava sul nome di Home
Assistant e sulla sua faccia di serie — una finestra intitolata «MODUS»
aperta da una riga che si chiama «prova». Adesso il tasto dei tre puntini si
porta dietro quei due campi, che erano gia' calcolati una riga sopra.

## 1.6.0.2

**La riga dello Zigbee esce da sola, nel registro dell'add-on.** La 1.6.0.1
aveva messo in piedi il rimedio al guasto muto — il ponte scrive cos'ha
trovato guardando la rete Zigbee, invece di lasciare indovinare — ma il
rimedio era muto anche lui. Quella riga la riempiva `rete()`, e `rete()`
partiva la prima volta quando qualcuno apriva la schermata Zigbee nell'app:
finche' nessuno la apriva, il riquadro della console restava nascosto e nel
registro non compariva niente. Solo che chi quella schermata non ce l'ha —
perche' la voce nel menu non compare, **che e' esattamente la domanda** — non
puo' aprirla per scoprire perche' non compare. Un cerchio, e dal campo si e'
chiuso cosi': «Ho aggiornato app ma niente, nei log non e' uscito».

Adesso la rete la si guarda all'accensione, e la riga va nel registro
dell'add-on insieme alle altre — accanto a «Home Assistant risponde», a «5
dispositivi abbinati», a «il centralino ci conosce». Il registro e' il primo
posto dove si guarda quando una cosa non c'e', ed e' dove il ponte dice gia'
tutto il resto di se'. Dice una cosa sola di tre:

- `la rete Zigbee di questa casa e' ZHA`
- `la rete Zigbee di questa casa e' Zigbee2MQTT, nella cassetta «zigbee2mqtt»`
- `nessuna rete Zigbee: nell'app la voce «Zigbee» non comparira' — <perche'>`

La terza porta con se' tutt'e due le ragioni, quella di ZHA e quella della
posta, perche' e' l'unica riga che quella persona leggera': se il motivo non
ci sta dentro, non sta da nessuna parte. Ed e' scritta come un avviso, non
come una riga qualunque, per chi il registro lo scorre cercando cosa non va.

Se la prima occhiata non trova niente si riguarda dopo mezzo minuto e dopo
due: all'accensione Home Assistant sta spesso ancora partendo, e l'add-on di
Zigbee2MQTT parte per conto suo, a volte dopo di noi. Scrivere «nessuna rete
Zigbee» in una casa che ce l'ha, e non correggerlo piu' fino al riavvio dopo,
sarebbe peggio del silenzio. E siccome adesso la rete si guarda comunque, il
riquadro «Zigbee» nella console dell'add-on si riempie da se' invece di
aspettare che qualcuno passi dall'app.

**Nella stanza, il nome glielo da' anche l'azione rapida.** «Leggo ancora
modus… sono azioni rapide, scene, queste — non modus.» La 1.6.0.1 aveva
corretto meta' del guasto: nella stanza il nome se lo prende da «Le tue
entita'» invece che da Home Assistant. Ma i rubinetti che un nome ce l'hanno
sono due, e il secondo non lo guardava nessuno — chi un'azione rapida ce l'ha
non ha nessun motivo di riscrivere la stessa entita' in un'altra scheda per
darle lo stesso nome. Il nome stava li', e nella stanza la riga continuava a
chiamarsi «Modus»: e' il `select` di un'integrazione tedesca, e vuol dire
«modalita'».

Adesso il nome e il segno arrivano anche dalle Azioni rapide. Dove ci sono
tutt'e due vince quello di «Le tue entita'», che di mestiere fa proprio dare
un nome a un'entita'; l'azione rapida il nome ce l'ha per fare un tasto, e
vale dove l'altro non c'e'. E un'azione rapida da sola in nessuna stanza ci
va: il nome lo presta, la riga non la crea — se no la pagina Stanze si
riempirebbe di tasti della Home che nessuno ha messo li'.

**Le «Novita'» nel Play Store raccontano la 1.6.0.** Sotto la 1.6.0 e sotto
la 1.6.0.1 c'era il testo della 1.5.4 — «Il numero dell'app e quello di casa
tornano uguali. Qui dentro non cambia niente» — perche' quei due file non li
aveva piu' toccati nessuno da marzo. Chi apriva la scheda dell'app sul
telefono leggeva quello, davanti alla versione con l'abbinamento Zigbee, il
volto o l'impronta, le fasce orarie e le stanze per piano.

## 1.6.0.1

Sette cose viste provando la 1.6.0 su un telefono e su una casa vera. Nessuna
funzione nuova: sono tutte correzioni, e due di queste toglievano fiducia a
quello che la plancia dice.

**Uno switch acceso non è più un «dispositivo non collegato».** Nel cruscotto
dell'installatore comparivano quarantatré apparecchi giù in una casa in cui
funzionavano quasi tutti. La prova sta nella scheda di uno switch UniFi:
stato **Connesso**, in casa, CPU al 5,7%, firmware aggiornato — e in fondo
all'elenco «Port 1 power cycle» e «Port 4 power cycle» col tasto grigio. Su
quelle due porte non c'è attaccato niente, quindi UniFi pubblica quei due
pulsanti come non disponibili. Due entità su venti, e la regola diceva: se
una tace, il dispositivo è giù. Non è un capriccio di UniFi — il blocco
bambini di un'asciugatrice spenta, il canale non usato di una presa multipla,
la ricarica di un'auto che non c'è fanno lo stesso. Adesso un apparecchio è
giù solo quando **tutte** le sue entità tacciono insieme, che è come si
presenta davvero uno irraggiungibile: una sola che parla vuol dire che la
strada c'è.

**Il Report divide per fasce subito, invece di aspettare un giro da Analisi.**
«Devo cliccare prima su Analisi, poi vado in Panoramica e cambia.» Il conto
si fa se c'è qualcuno che guarda la Panoramica — sono settecento righe
chieste al Recorder, e farle per una pagina che nessuno ha davanti sarebbe
lavoro buttato — ma quella domanda era una fotografia, e rispondeva per
l'istante in cui la si faceva. Il pacchetto del mese arriva mentre il Report
si sta ancora aprendo: la risposta era «no», e non si riprovava più. Da qui
il giro da Analisi, che non era un rimedio ma il dito che dava la seconda
occasione al posto del codice. E non mancava solo il blocco: finché il conto
non c'è, «Costo Reale» resta sulla stima invece della spesa contata ora per
ora — **32,16 € nella tessera e 19,85 € nel blocco**, a tre centimetri di
distanza. Adesso il pacchetto si mette da parte e si aspetta di essere
guardati.

**Il ponte dice che rete Zigbee ha trovato, invece di tacere.** Una casa che
ha Zigbee e un ponte che non lo trova erano indistinguibili da una casa che
Zigbee non ce l'ha: in tutt'e due i casi la voce nel menu dell'app non
compare, e chi guarda non sa né quale dei due gli è capitato né cosa andare a
controllare. Adesso la console dell'add-on lo scrive in una riga, accanto a
quella del centralino: «la cassetta si chiama zigbee2mqtt», oppure «in 2
secondi non ha risposto nessuno», oppure «Home Assistant non fa ascoltare
MQTT». E la cassetta si trova anche quando il suo prefisso ha una barra
dentro: la funzione che lo legge era preparata per quel caso, ma la domanda
lo rendeva impossibile — in MQTT il `+` copre un livello solo.

**Nel cruscotto i dispositivi non collegati si leggono tutti.** Erano dodici
più «e altri 31», e quella scritta non risponde alla domanda per cui quel
riquadro esiste: chi installa ci va a cercare dentro **quali** cose sono giù,
perché è da lì che decide se prendere la macchina. Il taglio non era nel
cruscotto, che disegna tutto quello che gli arriva: era nel ponte, e stava a
dodici per una ragione di impaginazione. Adesso sta a duecento, che è una
guardia contro un elenco che cresce senza fine.

**Il nome che dai a un'entità arriva anche nella stanza**, non solo nel suo
elenco. Le righe di «Altro in questa stanza» le riempiono due rubinetti:
l'assegnazione a mano, che sa **dove** e del nome non sa niente, e «Le tue
entità», che sa dove, come si chiama e con che segno. Vinceva la prima
arrivata, tutta intera — e siccome la mappa a mano si legge per prima,
un'entità scritta in tutt'e due perdeva il nome che le era stato dato e
tornava a chiamarsi come la chiama Home Assistant. Adesso si decide campo per
campo: la stanza la dice quella scritta a mano, il nome e il segno l'unica
delle due che ce li ha.

**I disegni degli elettrodomestici non abbagliano più al buio.** Il palco su
cui stanno era una radiale azzurro chiaro su fondo quasi bianco, uguale per
tutti e due i temi: su una pagina scura diventava una lastra, e il disegno —
che è bianco e acciaio — ci si perdeva dentro invece di staccarsi. Guardati
tutti e ventidue prima di toccare: su un palco scuro si leggono meglio, non
peggio. I palchi erano due, quello a riposo e quello di quando l'apparecchio
è in funzione, e il secondo al buio era il peggiore.

**Tre cose più piccole, dalla stessa sera.** La tessera «Non rispondono» si
chiama **Dispositivi non connessi** e ha finalmente un disegno suo: era
l'unica della Home che ricadeva su un'emoji, e accanto a sei oggetti disegnati
si vedeva che era più grande e fuori asse. Le didascalie che scorrono sotto le
tessere vanno a **metà velocità**: andavano a una quindicina di punti al
secondo, e un tetto sbagliato faceva correre proprio le più lunghe, che sono
quelle che si fa più fatica a leggere.

## 1.6.0

Il numero passa a **1.6.0** e non a 1.5.9.17, perché qui non ci sono
correzioni: ci sono due cose che l'app prima non sapeva fare, l'energia che
comincia a rispondere a «a che ora costa», le stanze che si dividono per
piano, e la plancia dentro Home Assistant che si apre in tre secondi invece
che in tredici. Trentasei giri di lavoro.

**Un dispositivo Zigbee si abbina dall'app, senza entrare in Home Assistant.**
«Vorrei poter abbinare un dispositivo zigbee direttamente dall'app.» È una
schermata sola, che va avanti da sé: si apre la rete, si aspetta, entra
qualcosa, gli si dà un nome. Che rete ci sia in casa non lo chiede a nessuno —
ZHA o Zigbee2MQTT lo scopre il ponte guardando la casa, e dove non c'è nessuna
delle due la voce nel menu non compare affatto, come la Console e il
Cruscotto. Il conto alla rovescia è quello del ponte e non un cronometro del
telefono: un cronometro qui direbbe «2:58» a rete già chiusa — telefono che
dorme, ponte riavviato — e chi preme il tasto di una presa davanti a una porta
chiusa non capirebbe perché non succede niente. E la voce è **solo su Android
e iOS**: nella webapp non c'è.

**E quando è entrato, la plancia chiede dove metterlo.** Il passo che manca
sempre: un dispositivo abbinato è un dispositivo che non si vede da nessuna
parte finché qualcuno non apre la configurazione. Adesso, appena gli si dà un
nome, si passa alla plancia e si apre un foglietto: otto sezioni — Luci,
Prese, Clima, Finestre, Varchi, Presenza, Temperature, Le tue entità — con
quella giusta già suggerita, e le altre entità dello stesso dispositivo
elencate con dove andrebbero. Su Zigbee entra un dispositivo, non un'entità:
ne porta cinque o sei e una sola dice cos'è, e quella si sceglie per ordine di
dominio invece di prendere la prima che arriva — l'ordine non è garantito, e
prendere la prima vuol dire la stessa presa fra le prese in una casa e fra i
sensori in un'altra. Niente è definitivo: nome, stanza e icona si cambiano
quando si vuole dall'editor della sezione. Trentasette righe nuove nei tredici
cataloghi.

**Il volto o l'impronta davanti all'app.** Un telefono sbloccato e lasciato
sul tavolo apre la casa di chi ce l'ha: le luci, le tapparelle, le telecamere,
chi c'è e chi non c'è. Adesso davanti ci si può mettere il riconoscimento —
all'avvio, tornandoci dopo un minuto, e prima delle tre cose che da un
telefono trovato aperto non si disfano: il cruscotto, un comando, togliere una
casa. Il volto e l'impronta **non escono dal telefono**: restano nel suo
coprocessore, e da lì torna un sì o un no — non passano dall'app, non arrivano
né a GdAHome né alla casa. La scheda lo scrive, e scrive anche cosa non copre:
porte e cancelli si aprono dalla plancia, e lì la guardia è il PIN
dell'azione. Di serie è spento, e accendendolo si prova subito: un lucchetto
che si chiude e non si apre più è peggio di nessun lucchetto, e chi si trova
l'app che non si apre la disinstalla — e con lei se ne va l'abbinamento. Su un
telefono senza lettore non si offre niente. Anche questo **solo su Android e
iOS**, e con lui dalla webapp se ne vanno Zigbee, Aiutanti e Automazioni: sono
cose che vogliono il telefono, e nel browser sarebbero porte che si aprono su
metà di quello che promettono.

**Il kWh può costare diverso a ore diverse** (#72). «Possibilità di inserire
prezzi diversi per fasce diverse, tipo 2 fasce impostabile con orario o anche
3 fasce.» Il kWh aveva un prezzo solo, e per chi ha un contratto a fasce
quello è una media inventata: la lavastoviglie delle undici di sera costa un
terzo in meno di quella delle quattro del pomeriggio, e una plancia che dice
lo stesso euro in tutt'e due le ore sta dicendo il falso proprio nel momento
in cui uno la guarda per decidere. In Energia → Impostazioni, sotto i due
prezzi di sempre: due o tre fasce, ognuna con l'ora da cui comincia e il suo
prezzo, più la riga del fine settimana — in Italia sta tutto nella fascia più
bassa, e senza quella il sabato verrebbe contato come un mercoledì. Di serie
sono spente, e chi non le apre non si accorge di niente.

**E il costo del mese diviso per fascia è un conto, non una stima** (#72).
«Hai corretto anche il report nella sezione energia che calcola i costi in
base a quelli configurati?» Quando le fasce sono nate c'era scritto, nel
codice, che su un periodo si poteva dare solo una stima perché «la plancia sa
quanti kWh sono passati, non in che ore». Era una limitazione nostra, non una
limitazione vera: il Report le statistiche orarie le chiede già — è così che
misura la quota di sole di un apparecchio — e se i kilowattora arrivano già
divisi per ora, ogni ora si mette nella sua fascia e il conto torna. In
Panoramica, subito sotto la griglia finanziaria: una barra a tre colori con le
quote, una riga per fascia con orario, kilowattora, percentuale, prezzo e
spesa, e il confronto che risponde alla domanda vera — le fasce mi convengono?
Esatto per le ore che ci sono: il Recorder tiene il passo orario per un pugno
di giorni, e più indietro restano i totali del giorno. Il blocco dice quanta
parte è l'una e quanta l'altra, invece di spacciare tutto per un conto. E
«Costo Reale» adesso è quel numero: due cifre diverse per la stessa spesa, a
tre centimetri di distanza, sarebbero il difetto peggiore di tutta la storia.

**L'andamento giornaliero si colora di fasce** (#72). Sotto le due linee di
sempre, la barra di ogni giorno alta quanto i kilowattora presi dalla rete e
divisa nei colori di F1, F2 e F3. Si aggiungono alle linee e non le
sostituiscono, perché raccontano un'altra cosa: «Consumo» è quello che la casa
ha usato, le fasce stanno sotto quello che si è comprato — che col
fotovoltaico è sempre meno. Mettere le tre fasce al posto della linea del
consumo avrebbe fatto sembrare che nei giorni di sole si consumasse meno,
quando invece si comprava meno: un grafico che dice il falso proprio nei
giorni in cui l'impianto lavora bene.

**«A che ora compri dalla rete», in ANALISI** (#72). Ventiquattro colonne,
alte quanto i kilowattora presi dalla rete in quell'ora di tutto il mese e
colorate come la fascia che le copre, con sotto l'ora in cui si compra di più
— con la sua fascia e la sua spesa. È l'altra domanda dietro le fasce, e
nessuno la fa a Home Assistant: quanto costa si legge in bolletta, a che ora
si compra no. E sapendolo si decide: la lavastoviglie alle undici di sera
invece che alle quattro del pomeriggio, l'auto in carica dopo mezzanotte. Su
un mese vero la risposta si legge a colpo d'occhio — la notte blu bassa, il
giorno arancio, la punta viola fra le sette e le nove di sera.

**Le stanze si aprono in elenco, divise per piano, con le pastiglie che dicono
e che spengono** (#17). «Rooms must be displayed in groups based on the
selected floor… Small icons should appear on the card to indicate the status
or count of lights, climate, power outlets, alerts, doors, windows and
temperature. Clicking on one of these should toggle the device without needing
to enter the room.» La pagina si apriva su una stanza, con la fila delle
linguette in cima: con cinque stanze funziona, con venti è uno scorrimento
orizzontale in cui si cerca il nome. Adesso si apre sull'elenco, e accanto al
titolo di ogni piano c'è quante luci sono rimaste accese lassù — la domanda di
chi sale le scale. Sulla tessera: luci accese, prese accese, i gradi, le unità
del clima, i varchi aperti, le porte non chiuse, e cosa non risponde. Esce
solo quello che ha qualcosa da dire, e una stanza senza sonda non scrive «0°».
Il tocco **non spegne: chiede** — «Spengo 3 luci?» per due secondi, e dopo che
si è spento resta cinque secondi l'annulla, che riaccende quelle che ha spento
lui e non «tutto com'era». Comandano solo la lampadina e la presa: i gradi non
sono un interruttore, una finestra non si chiude da una pastiglia.

**I piani si gestiscono davvero, e due stanze omonime non si rubano più le
entità** (#17). «Posso creare bagno primo piano e bagno secondo piano e le
entità poi devono funzionare divise, non è la stessa stanza.» I piani c'erano
ed erano tre righe in fondo alla scheda Stanze: non si ordinavano — e l'ordine
è quello con cui si sale le scale, quindi decide la pagina Stanze, le scene
delle luci e le tapparelle — non si rinominavano, non avevano un segno, e il
cestino toglieva il piano alle sue stanze senza dire quante fossero. Adesso il
pannello «I piani della casa» sta in cima alla scheda, con le frecce, il
segno, la rinomina che si porta dietro le sue stanze e il cestino che chiede
prima. E nella finestra «Modifica stanza» il Piano non è più una casella di
testo: «primo piano» accanto a un «Primo piano» faceva due piani, cioè la
stessa casa divisa in quattro per una lettera. **Il difetto** era l'altra
metà: un'entità assegnata col nome della stanza finiva nella prima che quel
nome ce l'aveva. Su due bagni di due piani diversi vuol dire mettere
l'interruttore di sopra nella stanza di sotto — uno spegne la luce sbagliata e
non capisce perché. Adesso l'identificativo vince sempre e il nome vale solo
quando è di una stanza sola; con due omonime la voce compare fra quelle senza
stanza, e l'editor lo dice su tutt'e due le righe. Peggio esteticamente e
meglio in tutto il resto, perché si vede e si va a correggerlo.

**Una tessera compare quando qualcosa non risponde** (#33). «Ho dei comandi
domotici in giardino che ogni tanto, causa segnale wifi non sufficiente, vanno
in offline: avere l'avviso mi allerta di ripristinarli per evitare che la
pompa resti ferma troppo a lungo.» È il guasto più cattivo che una casa
domotica abbia, perché è muto: una presa che sparisce non fa rumore, la sua
tessera resta con l'ultimo valore che aveva, e uno se ne accorge quando la
piscina è verde. La tessera **non c'è** finché non c'è niente da dire, ed è il
punto: una tessera verde fissa che dice «tutto a posto» diventa invisibile in
una settimana, e il giorno che diventa rossa nessuno la guarda più. Compare
quando qualcosa tace, dice quante e quali e da quanto — cinque minuti è un
riavvio e passa da solo, due giorni è una presa da andare a premere — e
sparisce da sola quando tornano. Conta solo `unavailable`: `unknown` vuol dire
«c'è e risponde ma non ha ancora un valore», ed è normalissima dopo un
riavvio. Contarla sarebbe una tessera rossa a ogni riavvio, cioè un avviso che
si impara a ignorare.

**Le entità che scegli tu, sotto il meteo, e solo quando servono** (#7). «La
mia idea è quella di avere la possibilità di aggiungere nella sezione sotto al
meteo le info di entità personalizzate, magari scegliere se visualizzare in
base allo stato. Esempio: quando la modalità vacanze è attiva lo mostra
altrimenti no.» Fino a sei, ognuna col suo nome, segno e colore. La condizione
è la metà che conta: una fascia che porta sempre tutto non è una fascia, è un
elenco — la regola di tutta la barra è che si vede quello che ha qualcosa da
dire adesso, e un numero c'è sempre. Allora lo dice un'altra entità — «questa
mi serve quando siamo via» — e se la condizione non si riesce a leggere la
pastiglia non si vede: se non si sa se siamo in vacanza, dirlo per scrupolo
vorrebbe dire dire una cosa che non si sa. Stanno subito dopo la presenza e
prima della temperatura, in fondo al gruppo delle cose accese: una lettura che
uno ha scelto apposta la sta cercando, mentre la temperatura di fuori è lo
sfondo su cui si guarda la casa.

**La presenza fra le pastiglie sotto il meteo** (#73). «Si potrebbe una
pastiglia sotto al meteo?» La tessera contava già in quante stanze c'è
qualcuno; la fascia una voce per lei non ce l'aveva. Sta fra gli stati e non
fra le notizie — dopo la musica, prima delle misure — per la stessa ragione
per cui la sua tessera non si accende mai: qualcuno in casa non è un allarme,
è la normalità. Il conto sono i posti occupati e non i rilevatori: una stanza
con tre rilevatori resta una stanza.

**Le tre funzioni della serratura, dal popup della Home** (#34). «Per chi ha
serrature smart vorrei si potesse già dal popup del widget in prima pagina
scegliere tra le 3 funzioni: sblocco senza apertura, sblocco completo,
blocco.» Le prime due il modello le sapeva già, ma il popup ne mostrava una
sola. La terza non esisteva affatto: la plancia sapeva aprire e sbloccare e
non sapeva **chiudere**, che su una serratura è metà comando. Ogni tasto si
chiama come il gesto che fa — tre lucchetti uguali in fila sarebbero tre
indovinelli — e prima viene quello che si può disfare, il blocco in fondo. Il
PIN protegge l'apertura, non la chiusura: chiedere un codice per chiudere la
propria porta sarebbe attrito senza sicurezza in cambio, col risultato che chi
ha fretta la lascia aperta.

**Un'azione rapida che apre tutte le prese** (#25). «Si potrebbe inserire
nelle Azioni rapide un pop up di tutte le prese?» «Popup tutte le luci» c'era
già; per le prese no, e una finestra delle prese la plancia ce l'ha — è quella
della tessera. Quindi non una seconda finestra, che alla prima modifica se ne
aggiusterebbe una sola, ma una porta: si dice il nome della tessera e si apre
la sua. E una casa senza prese configurate non lascia il dito su un tasto che
non fa niente: porta dove si configurano.

**Un menu a tendina si sceglie ovunque, e nella stanza si comanda invece di
uscirne.** «Dove nella sezione entità viene inserita una entità select, fai
aprire popup dove si sceglie la modalità di quel select.» Il popup c'era, ed
era di uno solo: le azioni rapide. Dappertutto altrove un menu a tendina era
una riga morta — e nella stanza era peggio, perché premerla portava in Home.
Quello era un difetto generale della stanza: un'entità assegnata a mano finiva
nel blocco «Altro», e «Altro» aveva una destinazione scritta in tabella,
`home`. Da lì in poi tutta la riga era un tasto, e quel tasto faceva una cosa
sola: uscire dalla stanza — non importava cosa ci fosse dentro. Lo stesso
difetto era già stato corretto tre volte, un genere alla volta; qui si
guarisce la regola: non avere una destinazione non vuol dire averne una
qualsiasi, vuol dire non andare da nessuna parte. Restano quattro righe
possibili e nessuna esce dalla stanza: quella che si accende ha la levetta,
quella che si fa partire la stella, quella che si sceglie i tre puntini, e
quella che si guarda e basta è una riga e niente più.

**Nella stanza c'è la card del clima, non una riga generica** (#11). «La
tessera del clima nella stanza ha uno stile diverso da quella della pagina
Clima.» Non erano due disegni in gara: nella pagina Clima c'è una card — i
gradi grandi, la barra fra minimo e massimo, l'ambiente sotto, il meno, il più
e l'interruttore — e nella stanza c'era la riga che si dà a qualunque cosa.
Vince la card, e non per gusto: è l'unica che risponde senza aprire niente
alle quattro domande che uno fa a un condizionatore — a quanto sta, quanto fa
in stanza, fra che estremi si muove, e come lo alzo o lo spengo. Non una copia
somigliante, che tornerebbe a divergere al primo ritocco: è la stessa card,
chiamata da lì. Nella stessa passata, la pagina Stanze diceva «Raffredda» dove
la pagina Clima dice «Raffresca» — la stessa macchina con due parole a due
dita di distanza.

**Le alette si muovono anche di lato** (#56). «I miei climatizzatori hanno
alette sia verticali che orizzontali, al momento vengono visti solo i comandi
per le alette verticali.» Home Assistant pubblica il secondo asse con la
stessa forma del primo e lo comanda con un servizio suo; il pannello ne
leggeva solo metà. Ora c'è una riga per asse, e i nomi si qualificano solo
quando c'è da distinguere: chi ha un asse solo continua a leggere «Alette»,
come ha sempre fatto.

**La TV accesa non dice più standby, e la potenza muta dice perché** (#47).
«Le tv anche se accese risultano sempre in stand-by»: la parola di un lettore
arrivava a un solo bivio, quello dell'«acceso generico», che porta a STANDBY —
e la TV in standby, parola che nessuno raccoglieva, diceva SPENTO. Ora la
stessa entità dice la stessa cosa da tutt'e due le parti. «Gli
elettrodomestici non mostrano i consumi»: la card pretende un sensore in W o
kW e scartava in silenzio tutto il resto, lasciando una card vuota e una
configurazione che sembrava giusta. Il caso vero è quasi sempre lo stesso —
l'integrazione porta i kWh, che contano quanto ha consumato in tutto e non
quanto assorbe adesso — e ora l'editor lo dice sotto il campo dove si sbaglia,
e dice in quale campo va quel sensore.

**La friggitrice ad aria si può scegliere** (#71). «Mi piacerebbe pilotare la
mia friggitrice ad aria della Philips.» Il disegno la plancia ce l'aveva da
sempre, insieme a quello del tostapane, ma nell'elenco delle cose che si
possono scegliere non c'era: chi ce l'aveva in Home Assistant, in plancia
doveva chiamarla «Presa». Adesso ci sono tutt'e due, e il nome
dell'apparecchio in Home Assistant le riconosce da solo. La sezione dei
dispositivi di cottura è un'altra cosa, e non è qui.

**L'entità scelta con la lente arriva in configurazione** (#70). «L'entità
assist che ho, in questo caso ollama, non resta salvata»: si sceglie, il nome
compare nella casella, e riaprendo la scheda la casella è di nuovo vuota. Il
perché era una parola sola. Quando si sceglie una riga del catalogo, il guscio
annuncia il cambio con un evento che **non risale** il documento, mentre
quello vero — che nasce quando una persona scrive e poi esce dal campo — sì.
Chi ascoltava sull'elemento lo sentiva; chi ascoltava sul documento non lo
sentiva mai. Contati: undici moduli usano la lente e ascoltano sul documento,
quattro in cattura — e quei quattro funzionavano da sempre. Gli altri sette
aspettavano un evento che non arrivava. Non era un caso di Assist: era una
parola mancante in una riga che riguarda tutti.

**Una sezione nascosta dall'elenco resta nascosta** (#68). «Quando seleziono
di non vederlo nella barra non scompare, rimane lì.» Spegnerla funzionava: la
voce spariva subito, e tornava al primo salvataggio. Nella mappa delle
visibilità un `false` vuol dire due cose opposte — «non l'ho ancora
configurata» e «non la voglio vedere» — e la passata che accende le sezioni
configurate le distingue leggendo un segno a parte. Quel segno però lo
scriveva un ascolto che guardava una cosa sola: la fascia dentro la scheda
della sezione lo faceva scattare, l'interruttore dell'elenco no. Due porte
sulla stessa decisione, e una sola lasciava detto di averla presa.

**La plancia dentro Home Assistant si apre in tre secondi invece che in
tredici.** «Da Home Assistant la plancia ci mette tantissimo a caricare,
invece da app apre subito»: da un video, la testata resta a «Caricamento…» dal
quinto al quindicesimo secondo. Sul filo del telefono i moduli viaggiano a
pacchi e compressi; dentro Home Assistant la pagina li chiede uno per uno
all'ingress, e l'ingress li serviva in chiaro — i trecentosessantotto file
dell'apertura sono nove megabyte e mezzo così, e tre compressi. Il sessantotto
per cento di roba che non doveva viaggiare. E non bastava comprimerli: Node ha
un filo solo, e stringerli tutti lo tiene fermo trecentodieci millesimi.
Quindi si stringe una volta e ci si tiene il risultato. Misurato sugli stessi
file: 9,34 MB → 2,95 MB sul filo, 94 ms → 3 ms dal secondo browser in poi.

**Tre sfocature calcolate per niente, e l'interruttore che non le toglieva.**
«C'è un notevole frame lag su app, vedi video»: misurato fotogramma per
fotogramma, ventisette fermate oltre un decimo di secondo in trentun secondi
d'uso. La barra in basso sfocava quello che poi copriva — il fondo pieno era
stato messo un anno fa e il vetro era rimasto acceso dietro, e un vetro
rilegge quello che ha dietro ogni volta che dietro si muove qualcosa. «Plancia
leggera» non lo toglieva: scriveva una stella in testa al documento, e fra due
`!important` della stessa origine decide prima la specificità — una stella
vale zero. E il disegno del guscio, il più caro di tutti, era l'unico che non
si fermava mai quando nessuno guardava.

**Nell'app la plancia si parcheggia quando nessuno la guarda.** Era la metà
che mancava: dentro Home Assistant chi la ospita le scrive addosso un segno e
lei smette di disegnare, ma nell'app quel segno non glielo scriveva nessuno.
Le sezioni restano tutte in piedi anche quando non si guardano — rifarle da
capo a ogni ritorno vorrebbe dire riaprire la plancia ogni volta — ma restare
in piedi non vuol dire restare al lavoro, e la plancia era l'unica che
continuava a disegnare per nessuno, col suo disegno da settecento righe, i
suoi timer e le sue animazioni, sotto una schermata che non la mostrava.

**Sul tablet le scritte della barra non si tagliano più.** «I testi delle
icone della navbar non entrano»: da una fotografia di un tablet con ventitré
sezioni accese, dieci scritte su ventitré tagliate a metà — «ANIM…», «AGEN…»,
«ELETT…». Dai 900 punti in su la riga si divideva fra le linguette, e con
ventitré dividere la riga vuol dire dare a ognuna il suo minimo: settantadue
punti, in cui per la scritta ne restano poco più di cinquanta.
«Elettrodomestici» ne chiede centosei. Adesso ogni linguetta è larga quanto la
sua parola, la scritta cresce da dieci a undici punti, e quello che non ci sta
si raggiunge scorrendo.

**La bolla di un carico non finisce sopra la Casa.** «Wallbox sta troppo
attaccato a casa»: non era attaccato, era sopra — fra i 769 e gli 820 punti di
larghezza si sovrapponeva al cerchio della Casa di quarantaquattro punti,
misurati. Due soglie per una stessa decisione: il guscio cambia tutto a 768, i
carichi si spostavano sulla riga stretta a 820, e nella fascia in mezzo la
bolla saliva restando grande in un palco rimasto alto. Adesso la soglia è una
sola. E siccome sul largo le bolle stanno su una riga, chi disegna guarda la
larghezza vera e le stringe quel tanto che basta: otto bolle da novantadue
punti ne chiedono settecentotrentasei, e in settecentoventicinque si
toccavano.

**La testata della Home non resta spenta, e il MiniPC incolonna le sue
misure.** «Quando entro nel widget energia e ritorno nella home spariscono le
3 lineette in alto a sinistra, il nome della Dashboard e l'icona della
configurazione. Per farli rientrare devo chiudere e rilanciare l'app.» Il
guardiano che riaccende la fascia dà per scontato che una pagina aperta ci
sia, e che sia una: ci sono due stati in cui non è così — nessuna pagina
attiva, o due — e in tutt'e due non ripara niente, e non ripara mai più. Non
si rincorre nessuno dei due: si rimette l'invariante che quella regola
presuppone, una pagina aperta e una sola. E «sui widget il mini pc non
incolonna bene le scritte»: la tessera legge dieci caselle e in finestra non
se ne vedeva nessuna delle otto che sono numeri, perché il MiniPC non era
nell'elenco delle tessere che disegnano le loro letture come caselle.

**Il cruscotto dell'installatore mostra anche le altre macchine di casa, e i
nodi giù fra le anomalie.** «Nel lato installatore devono comparire anche
eventuali macchine inserite e nodi presenti.» Chi ha un cluster — un Proxmox,
un NAS, un secondo mini PC — lo dichiara nella sezione MiniPC, e da lì non
usciva: chi installa vedeva la macchina di Home Assistant e non le altre, cioè
non vedeva proprio quelle su cui nessuno guarda mai. Una macchina che non sta
in piedi finisce anche fra le anomalie, che è dove chi installa guarda per
primo. Viaggiano i numeri e il nome scelto da chi abita; le entità no —
servono in casa per sapere cosa leggere, e di lì non escono.

**La sezione MiniPC si accorge della configurazione, e il cruscotto legge le
caselle mappate a mano.** «Ho inserito manualmente i dati della sezione dal
configurazione, se la apro vedo vuoto poi chiudo e riapro ed escono; da app
sono vuoti; e da cruscotto installatore non escono le informazioni.» Due
guasti diversi. Il guscio la mappa delle caselle se la prende una volta sola:
chi la cambia dopo non ci scrive dentro, la sostituisce — e nessuno
ridisegnava, così la pagina restava su NON CONFIGURATO finché non si usciva e
si rientrava. Nell'app quello è il caso normale, non l'eccezione. E il ponte
CPU, RAM e temperatura le cercava solo nei nomi di serie di System Monitor:
chi ha compilato a mano la sezione ci ha messo le entità che la sua casa
pubblica, e quelle il rapporto non le guardava — la plancia mostrava i tre
numeri e il quadro diceva «non comunicato» sugli stessi tre.

## 1.5.9.16

**Il popup di un'azione rapida disegna la sua icona, non ne scrive il nome.**
Con un'azione che porta un'icona del catalogo, in cima alla finestra delle
voci si leggeva `mdi:home` sopra il titolo, che ci finiva pure sotto. Adesso
il disegno passa dal motore delle icone, come in tutto il resto della
plancia: un simbolo scelto a mano resta il simbolo, un token diventa il suo
disegno.

**L'avvio dell'ultimo ciclo non è più l'ora in cui apri la scheda** (#65).
«Se apro la scheda dopo 10 minuti che un elettrodomestico è già in funzione mi
indica che è appena iniziato il ciclo.» Il contatore apriva il ciclo con
l'istante in cui vedeva «in funzione» per la prima volta: quando stava già
guardando quell'istante **è** l'avvio, ma quando nessuno guardava — browser
chiuso, plancia appena aperta — è solo l'ora in cui si è cominciato a
guardare. Adesso sono tre risposte: se la casa lo sa dire (un sensore
`binary_sensor` di attività, dove `last_changed` è davvero l'avvio) vale
quella; se la macchina è partita sotto gli occhi, l'avvio è quello; se la si è
trovata già in funzione, la scheda scrive **«da prima di» le 10:35** e la
durata **«almeno 1h 10m»**, invece di far passare una supposizione per una
misura.

**Il numero grande della tessera non esce più dalla sua scatola** (#30). «Su
Google Chrome si vede male il numero, che è sovrapposto.» Il numero è Oswald a
quaranta, e un margine negativo gli toglie l'aria che quella riga si porta
dentro. Quel margine però è tarato su quel carattere a quel corpo: un valore
più lungo passa a Inter a venti, e lì toglieva più di quanto la riga fosse
alta — una scatola di cinque pixel per un testo che ne occupa trentadue, e il
resto finiva sopra l'insegna e sotto sulla didascalia. Non era Chrome: era
qualunque tessera con un valore di otto caratteri o più.

**Le tre linee per tornare in Home Assistant funzionano anche da computer**
(#35). «Se c'è la modalità kiosk attiva c'è questo problema, se è disattivata
no»; e «da app installata su Mac uguale, invece su telefono iPhone e Android
tutto ok». Il tasto chiedeva a Home Assistant di aprire la barra laterale: su
uno schermo stretto quella barra è un cassetto e si apre — ed è perché sul
telefono andava — su uno largo non è un cassetto, e lì non c'era niente da
aprire. Adesso su schermo largo rimette la barra della dashboard, quella che
il kiosk toglie, col suo menu e le sue linguette; premuto di nuovo se ne va.

**Il rilascio dice se l'app è arrivata davvero nel negozio.** «L'apk
dell'ultima release non è arrivato nello store»: il registro scriveva
«pubblicato» e il lavoro diventava verde, ma quella riga voleva dire soltanto
che Google aveva accettato la consegna — non che il pacchetto fosse sulla
pista. Adesso, dopo la consegna, lo strumento riapre una modifica, **riguarda
la pista** e scrive cosa ci vede: «il negozio conferma: la 1050915 è sulla
pista «alpha», stato completed». Se non la vede lo dice a chiare lettere, con
le versioni che invece ci sono, e non finge un rosso: la consegna è andata,
il pacchetto può essere ancora in lavorazione o in revisione. E `--piste`
adesso dice anche lo stato di ogni versione, non solo il numero.

**La tessera delle finestre conta anche le tapparelle, e nel nome lo dice**
(#64). «Ho provato ad associare oltre che alla tapparella anche il sensore
finestra della stessa, ma facendo così il widget mostra solo 1, ma ci sono 4
tapparelle aperte e 1 sensore della finestra aperto: dovrebbe mostrare
entrambi.» Era il prezzo della #442 pagato dall'altra parte: per non chiamare
«finestre aperte» quattro tapparelle tirate su, il numero grande aveva smesso
di contarle — con quattro su e una finestra aperta diceva «1», con quattro su
e nessuna aperta diceva «0» sopra la scritta «4 alzate». Adesso dove ci sono
tutte e due le cose la tessera si chiama **Finestre e tapparelle**, il numero
conta quello che la tessera elenca, e la didascalia le tiene separate. La
pastiglia sotto il meteo non cambia: lì una tapparella alzata non è una
finestra aperta, e continua a dire le ante aperte e basta.

## 1.5.9.15

**Nell'app, cambiando casa, la testata della plancia diceva ancora la casa di
prima.** «Passando da una casa all'altra il titolo resta quello di prima — i
dati sono quelli giusti — finché non si chiude e si riapre l'app.» Erano due
cose, e si correggono tutte e due. La plancia scriveva il titolo solo
all'avvio, da quello che il deposito del browser aveva in quel momento, e la
configurazione che arrivava dopo dal ponte rifaceva tutto tranne la testata:
adesso rifà anche lei, e vale dovunque la plancia si apra. E nell'app tutte le
case tenevano le loro cose nello stesso deposito — la plancia lo chiama col
nome che le dà il ponte, uguale per ogni casa — quindi la casa al mare partiva
dalla configurazione di casa: adesso ogni casa ha il suo, e la prima volta si
riempie da quello di prima, così il tema scelto non si perde, nemmeno per chi
di casa ne ha una sola.

**Un'azione rapida su un menu a tendina fa scegliere la voce.** «Sotto il
comando scena, se inserisco un'entità che è un select mi devi far scegliere
cosa far partire.» Un `select` non si accende e non è una scena: ha delle
voci, e il tasto chiedeva a Home Assistant un servizio che non c'è, in
silenzio. Adesso il tasto apre un **popup con le voci del menu**, con quella
di adesso segnata, e mette quella che si tocca. Chi vuole un tasto secco la
fissa nell'editor, nella riga «Quale voce» che compare appena l'entità è un
menu a tendina: allora il tasto la mette senza chiedere, e si accende quando
la casa è su quella voce.

**Le stampanti sotto il meteo.** «Sulla sezione stampanti riesce a mettere i 4
colori? che poi va sulla home sotto il meteo quando c'è un sottosoglia?» I
quattro colori c'erano già — nero, ciano, magenta, giallo, ognuno con la sua
barra e il suo colore vero, ambra sotto il 25% e rosso sotto il 10% — e la
tessera Stampanti in Home contava già quante hanno qualcosa da dire. Sotto il
meteo no: adesso la fascia ha una pastiglia per le stampanti, che compare solo
quando una è ferma o una cartuccia è agli sgoccioli, rossa se è ferma, e
toccandola si apre la tessera. Si spegne dalla configurazione della barra come
le altre voci.

**Il cruscotto non chiede più la chiave, da nessuna parte.** Tre strade, e
prima ne andava una sola. **Dall'app web** la consegna della 1.5.9.14 non
arrivava: chi ospita la pagina doveva trovare il riquadro e indovinare il
momento. Adesso è la pagina a **chiedere** la chiave a chi la contiene o a chi
l'ha aperta, finché qualcuno risponde; l'app e la tessera in Home Assistant
rispondono, a quella pagina e a nessun'altra. **Dal telefono**, «Apri nel
browser» apre il browser del sistema, a cui l'app non può parlare — e la
chiave nell'indirizzo non ci va, che finisce nella cronologia: l'app chiede al
quadro un **biglietto**, che vale un minuto e una volta sola, e lo mette lei
nell'indirizzo; il cruscotto lo cambia con la chiave, la tiene come se fosse
stata battuta, e toglie il biglietto dall'indirizzo. **Dalla console
dell'add-on in Home Assistant**, il tasto «Apri il cruscotto» apre una scheda
già aperta: il biglietto lo chiede la casa al quadro con la chiave delle sue
opzioni, che da lì continua a non uscire. Chi apre l'indirizzo a mano continua
a battere la chiave una volta, come prima.

**Il cruscotto dice di chi è il problema quando l'editor non si apre.** «Questo
quadro non ha la plancia da servire» si leggeva come se mancasse la plancia
della casa. Manca la copia dei file che il quadro serve nell'editor, e la porta
`accendi.sh`, da rilanciare una volta sulla macchina del quadro (vedi
1.5.9.14): adesso lo scrive, e dice a chi chiederlo.

## 1.5.9.14

**Dal cruscotto si apre l'editor vero della plancia.** Il tasto
«Configurazione» nel capitolo «Le plance» non apre più una casella di JSON:
apre la Configurazione di DashboardModern — quella con «Configura Entità»,
le stanze, le sezioni, i widget — servita dal quadro in un riquadro sopra il
cruscotto. La pagina crede di parlare con Home Assistant e parla col quadro,
che di casa ha soltanto quello che la casa gli ha mandato: com'è fatta la
plancia e **l'inventario** — quali entità ci sono, come si chiamano, cosa
sanno fare, in quale stanza stanno, a quale dispositivo appartengono. Mai
cosa stanno facendo: gli stati escono come «non lo so», le immagini e i
flussi delle telecamere non escono, un comando a un dispositivo il quadro
lo rifiuta per nome. Ogni modifica salvata diventa un lavoro che la casa
ritira appena passa, come prima. Prima di aprire, il cruscotto chiede alla
casa com'è fatta la plancia **adesso**, e la casa in linea risponde in pochi
secondi. Serve il terzo interruttore, come prima; accendendolo, adesso escono
anche i nomi dei dispositivi e le capacità delle entità, e la scheda lo dice.
Sulla macchina del quadro va rilanciato `accendi.sh` una volta, perché la
plancia da servire arrivi accanto al quadro.

**Una plancia aggiunta dal cruscotto nasce da sola, in pochi secondi.** Non
c'è niente da confermare in casa, e non c'era nemmeno prima; ma «in attesa che
la casa la crei» si leggeva come un permesso da dare, e arrivava col rapporto
del minuto dopo. Adesso il quadro sveglia la casa in linea appena si preme
«Aggiungi» — o «Salva» sui nomi — e la casa passa subito: la plancia compare
nel menu laterale mentre si guarda. Se un impianto ha spento «il marchio di
chi installa», il cruscotto lo scrive invece di lasciar aspettare una plancia
che non nasce.

**Il logo dell'installatore si mette anche dalla scheda di un impianto.** Nel
capitolo «Le plance» c'è lo stesso riquadro della pagina Abbinamento: chi
l'ha messo all'abbinamento lo ritrova, chi non l'ha messo lo mette da lì. È
lo stesso logo per tutti i suoi impianti, e lo dice.

**Nell'app web il cruscotto non chiede più il codice.** Il codice sta nella
scheda dell'add-on, e l'app lo consegnava al riquadro solo sul telefono: nel
browser si contava sul deposito della pagina, che dentro il riquadro di un
altro sito è a parte e a volte non dura nemmeno la sessione. Adesso lo
consegna anche lì, e anche alla scheda che apre il tasto «Apri nel browser».

## 1.5.9.13

**Le icone degli aggiornamenti arrivano tutte nel cruscotto.** Nella 1.5.9.11
era stata sistemata l'icona che sta in casa; quella dei marchi di Home
Assistant — Home Assistant stesso, il sistema operativo, Frigate — il rapporto
se la scaricava per conto suo, con uno scaricatore diverso da quello dell'app,
e in una casa vera non portava niente, senza dirlo: nell'app i loghi c'erano,
nel cruscotto restava la lettera. Adesso la strada è una sola, quella
dell'app: se un'icona si vede nell'app, si vede nel cruscotto. E il tetto per
un'icona è passato da 24 a 64 KiB, che è quello che il cruscotto accetta: un
marchio colorato da 256 punti li passava, e non partiva. Quello che non
arriva, adesso, si legge nel registro dell'add-on.

**Nel cruscotto la fila «tutti» è quella di serie.** Sotto l'anello c'erano
solo offline, da verificare e in ordine, e a pagina aperta nessuna era accesa:
non si capiva che si premono. Adesso la prima fila è «tutti», accesa di serie,
e le altre tre filtrano.

**Dalla gestione si rinomina un installatore.** Il tasto «Rinomina» accanto a
«Limite»: il nome nuovo compare nel suo cruscotto e, al rapporto dopo, nelle
plance dei suoi impianti. Fino a ieri l'unica via era eliminarlo e rifarlo,
cioè riabbinare ogni impianto.

**Ogni plancia porta i nomi che sceglie l'installatore.** Nel cruscotto, nel
foglio di un impianto, c'è il capitolo «Le plance»: per ognuna due caselle. Il
**nome della plancia** va nel menu laterale di Home Assistant e in cima alla
home; il **nome all'avvio** compare col suo logo mentre la pagina si apre,
nell'app e dentro Home Assistant. Arrivano in casa col rapporto dopo. Fino a
ieri la prima plancia prendeva da sola il nome dell'installatore, e nel menu
laterale compariva il nome utente al posto di «Casa»: quello non succede più, e in
quelle case il titolo torna «GdAHome» finché lui non ne sceglie uno. Un titolo
scritto in casa, dall'app, resta finché l'installatore non sceglie qualcos'altro.
Per farlo, il rapporto porta anche **profilo e titolo di ogni plancia** — nomi
di cose in casa, non di chi ci abita — e lo si legge, come tutto il resto,
nella console dell'add-on. Un impianto con l'add-on precedente non manda
l'elenco, e il cruscotto lo dice invece di far finta. E dallo stesso capitolo
se ne **aggiunge una**: «Una plancia in più», col suo nome, e la casa la crea
al rapporto dopo, vuota come una aggiunta dall'app; da quel momento è come le
altre. Di plance se ne tengono otto, contando quelle in attesa, e da qui non
se ne toglie nessuna: si toglie da casa. Dalla gestione le scelte si leggono e
basta.

**Dalla Configurazione della plancia si riapre il menu dell'app.** Nell'app e
nel browser, aperta la Configurazione dal menu, non c'era più un tasto per
tornare indietro: la testata della plancia lì non c'è, e la barra in fondo è
nascosta apposta. Adesso nel riquadro in cima, a sinistra del logo, c'è lo
stesso ☰ della home, e apre lo stesso menu.

**La plancia si configura dal cruscotto, con un terzo permesso della casa.**
Accanto ai nomi di ogni plancia, nel capitolo «Le plance», c'è il tasto
**Configurazione**: apre com'è fatta quella plancia — sezioni, stanze, entità,
disposizione, la configurazione intera — e la si riscrive; l'impianto ritira la
modifica al rapporto dopo, e com'è andata si legge nel foglio dell'impianto e
nella console dell'add-on. Il tasto c'è **solo** dove chi abita la casa ha
acceso un terzo interruttore nelle opzioni dell'add-on, «Lascia che chi ti ha
fatto l'impianto configuri la plancia da lontano»: è a parte dalla manutenzione,
perché lasciar installare un aggiornamento e lasciar rimettere mano alla
propria plancia sono due cose diverse. Quello che passa è la configurazione; le
telecamere no: gli indirizzi dei flussi non partono da casa, e una
configurazione che ne contenesse uno la casa la rifiuta e lo scrive nel
rapporto. La configurazione viaggia su una strada sua, non dentro il rapporto —
è la casa che la manda quando il cruscotto dice di non averla, e che passa a
ritirare quella scritta — e il rapporto porta solo un numero in più per
plancia, la revisione, così il cruscotto sa se quello che tiene è ancora quello.

**Il controllo delle batterie dice di cosa parla.** Nel cruscotto si chiama
«Batterie dei dispositivi», e la tessera dello stato «Batteria più bassa dei
dispositivi»: sono le pile dei sensori e dei telecomandi, non una batteria di
casa. E le case, nell'elenco, sono card.

**Le icone della barra non spariscono più su iPhone.** «Le icone in basso
vanno e vengono»: il posto c'era, il nome sotto pure, e in mezzo niente, finché
non tornavano tutte insieme. Nella 1.5.9.1 si era portata ogni sfumatura dentro
il suo disegno, e non è bastato — chi l'aveva segnalato ha risposto «uguale a
prima». Un video guardato fotogramma per fotogramma ha detto perché: fra le
caselle vuote c'erano anche le emoji, che sfumature non ne hanno. Quello che le
caselle vuote avevano in comune era il filtro grafico che spegneva le voci a
riposo, e su iPhone un filtro dentro una barra che scorre si ridipinge quando
gli pare. Adesso le caselle della barra non hanno filtri, in nessun tema: le
voci a riposo restano appena spente per opacità, e a dire qual è quella aperta
ci pensano la pastiglia e il nome.

## 1.5.9.12

**Il cruscotto ha una faccia nuova.** Si chiama Aurora: un cielo che sfuma
dietro tutto, vetro smerigliato sopra, angoli larghi, un carattere solo e
nessuna scritta in maiuscolo. Non è un ritocco: è ridisegnato da capo per chi
lo guarda dal telefono in mezzo a un cantiere, e deve leggersi da lontano.

La schermata delle case ha tre pezzi. In cima **l'anello**: tutti gli impianti
in un cerchio, colorato in proporzione a come stanno, con sotto le tre file —
offline, da guardare, a posto — che si premono e filtrano. Poi **da guardare
adesso**: una carta per ogni casa che chiede qualcosa, che scorre di lato; si
apre e mostra **solo quello che non va**, e «Mostra tutto» apre il resto. In
fondo **tutti gli impianti**, una card per casa con la linea degli
ultimi quattordici giorni, che batte quando arriva un rapporto. Una casa si
apre in un foglio che sale dal basso, con la stessa scheda di prima a
capitoli; i metri della macchina sono diventati anellini. La barra delle
schermate sta in cima e ci resta mentre si scorre — e nell'app non lascia più
quella fascia vuota sopra la testata. Gli avvisi sono una riga in basso, non
più una finestra del browser.

Il carattere lo serve il cruscotto, da casa sua: il browser di chi apre queste
pagine — da fuori o dentro Home Assistant — non va a farsi vedere da nessun
altro, nemmeno per un carattere. Il cruscotto nell'app cambia da solo, senza
aggiornare l'app: quello che l'app fa vedere è la pagina del cruscotto.

**Chi gestisce il cruscotto vede gli impianti di ogni installatore.** Fino a ieri la
gestione contava e basta — quanti impianti ha ognuno, non quali. Adesso vede
di ognuno i nomi che gli ha dato, come stanno, quante entità ha ciascuna, e
apre la stessa scheda che apre lui: **in sola lettura**, e con la stessa
grafica. La regola è cambiata di poco e conta molto: le case arrivano alla
gestione dalla stessa strada da cui arrivano all'installatore, quindi lì non
arriva una riga che non arrivi anche a lui — i numeri che ogni casa manda da
sé, e i nomi solo dei dispositivi che non rispondono. E da lì non si tocca
niente: non si installa, non si riavvia, non si rinomina. Il limite si cambia
in una riga sotto l'installatore; congelare, rifare la chiave ed eliminare
chiedono conferma in due tempi, con scritto sotto cosa succede.

**Dal cruscotto si riavvia Home Assistant.** È il tasto per il giorno che
un'integrazione si impunta e chi ci abita non c'è: prima si telefonava a casa
per far premere «Riavvia». C'è solo se quella casa ha aperto la manutenzione,
solo se lì non sta già succedendo altro, e chiede conferma in due tempi. La
casa lo esegue al prossimo rapporto, come fa per un'installazione — e come per
un'installazione dice di no da sola se il cruscotto glielo chiedesse senza
permesso. È il secondo verbo che il cruscotto conosce, dopo «installa», e non ce
ne sono altri. Serve questa versione dell'add-on in casa: un ponte più vecchio
il riavvio non lo sa fare, e lo dice.

**E le parole sono quelle giuste.** Tutte le scritte del cruscotto e della
gestione sono state riviste con termini coerenti: gli impianti sono
«impianti», gli stati sono «offline», «da verificare» e «in ordine», i tasti
dicono cosa fanno — «Genera codice», «Salva», «Rimuovi», «Aggiorna» — e le
conferme in due tempi dicono «Premi ancora per confermare». La sezione degli
avvisi via web, che nessuno usava, non c'è più.

## 1.5.9.11

**Nel cruscotto tornano le icone degli aggiornamenti.** Quelle che si vedono
nell'app — Home Assistant Core, il sistema operativo, Frigate, il minipc — nel
cruscotto erano un quadratino vuoto, e per chi guarda dodici case di fila un
elenco senza facce è un elenco che si legge peggio.

Il motivo era una sola riga. Le icone non le scarica il browser di nessuno: le
va a prendere il ponte, a casa, e le manda insieme al rapporto. Solo che
quando l'indirizzo dell'icona era **di casa** — `/api/...`, cioè una cosa che
esiste dentro Home Assistant e da fuori no — il ponte rispondeva «quell'icona
non esiste», che è una risposta definitiva: non si richiede più. Ma quelle
icone esistono eccome, e il ponte le sa prendere da sempre: è la stessa strada
che usa l'app, che infatti le vede. Adesso la usa anche per il quadro.

Sistemare il ponte però non bastava: il quadro quel «non esiste» se l'era già
scritto, e non l'avrebbe richiesto mai più. Adesso **un no scade**. Richiederlo
costa una riga di rapporto e una domanda che la casa si fa in memoria — per un
firmware che un'icona non ce l'ha davvero il no torna uguale e non viaggia
niente — e in cambio una risposta sbagliata non resta lì per sempre. È la
risposta che nessuno rimette mai in discussione: per questo va rimessa in
discussione ogni tanto.

**Le note di una versione si leggono, invece di leggersi coi cancelletti.**
«Cosa cambia, per intero» apriva il CHANGELOG così come è scritto: `## 5.3.0`
col cancelletto davanti, gli elenchi con gli asterischi, il grassetto con le
stelline. Nell'app le stesse identiche parole si leggono disegnate. Una cosa
sola mostrata in due modi diversi sono due cose da imparare invece di una.

Adesso il quadro le disegna come le disegna l'app, con lo stesso lettore e le
stesse regole: titoli, elenchi, righe che separano, blocchi di codice, e dentro
la riga grassetto, corsivo, codice e link. Anche quella di cominciare dalla
versione nuova, e non dal principio della storia. E quella più importante:
**quello che non sa disegnare non lo butta, lo lascia scritto com'è** — una
tabella esce con le sue barre e si capisce lo stesso, un pezzo mangiato no.

Quelle parole le ha scritte chi ha fatto l'aggiornamento, non noi, e fra lì e
lo schermo non c'è nessun altro che le guardi: prima si scappano tutte, e i
tag li mette solo il quadro. Un `<script>` scritto dentro le note si legge
`<script>`. I link si possono premere — si aprono di fianco, e senza portarsi
dietro l'indirizzo del quadro di nessuno.

**E si dice «si aggiorna dal suo apparecchio».** C'è roba che da qui non si
installa: certi firmware vogliono il pulsante sull'oggetto. L'app lo dice
così; il cruscotto se l'era inventata un'altra frase, che non vuol dire niente
per nessuno. Adesso è la stessa, e c'è una prova che lo tiene fermo.

## 1.5.9.10

**Adesso il codice del cruscotto arriva davvero.** Nella 1.5.9.9 quasi mai:
il ponte lo dà solo a chi amministra la casa, e per sapere chi amministra
guarda l'elenco degli utenti — che tiene in memoria e chiede a Home Assistant
quando serve. Ma l'app quella domanda la fa **una volta sola, nell'istante in
cui il filo si alza**: cioè esattamente quando quella memoria è ancora vuota.
Il ponte rispondeva «non so chi sei», il codice non partiva, e siccome l'app
non lo richiedeva quella sessione restava senza. Riassociare il telefono non
serviva a niente.

Adesso «non si sa» non è più un no: il ponte va a vedere. Aspettare una volta
per collegamento non costa niente a nessuno, e chi risponde davvero no resta un
no. Se Home Assistant non risponde affatto, fra le due si sceglie quella che
non apre niente.

E l'app non si tiene più quel «niente codice» per tutta la sessione: finché c'è
una porta di cui sa l'indirizzo ma non il codice riprova, poche volte e poi
basta — chi non amministra quel codice non lo avrà mai, e continuare a
chiederlo sarebbe un giro che non finisce.

## 1.5.9.9

**Dall'app, Cruscotto e Gestione non richiedono più il codice.** Il codice sta
già nella scheda dell'add-on — è quello che fa esistere la voce — e dentro Home
Assistant la pagina non lo richiede da un pezzo: gliela passa la tessera.
Nell'app se lo faceva ribattere, perché l'app aveva solo l'indirizzo e non il
codice. Due volte lo stesso codice, e la seconda è quella che fa pensare che la
prima non abbia funzionato.

Adesso è il ponte a darlo, sulla stessa risposta con cui dice se quella casa ha
il cruscotto, e l'app lo consegna alla pagina **per la stessa strada della
tessera** di Home Assistant: un messaggio, non l'indirizzo — un `#chiave=…`
finirebbe nella cronologia e in ogni schermata mandata per chiedere aiuto.

**Lo riceve solo chi amministra quella casa.** In Home Assistant quella voce è
riservata a chi amministra, e darla sul filo a chiunque abbia abbinato un
telefono vorrebbe dire una porta più aperta dall'app che da casa: di là di quel
codice c'è l'elenco dei clienti di qualcuno. Chi non amministra — e chi ha
abbinato il telefono prima che il ponte sapesse di chi fosse — la voce continua
a vederla e il codice continua a battersela, come prima.

## 1.5.9.8

**Il quadro adesso dice quale versione sta girando.** Prima non lo diceva da
nessuna parte: `/salute` diceva soltanto di essere vivo, la soglia è un testo
fisso, e le pagine mostrano la versione _delle case_, non la sua. Per sapere se
una correzione era arrivata bisognava entrare nella macchina e leggere un
registro — cioè proprio la cosa che questo quadro esiste per non dover fare.

Il numero c'era già: lo scrive il giro degli aggiornamenti quando **scambia** il
codice, e lo scrive solo dopo che le prove di quella versione sono passate.
Mancava qualcuno che lo leggesse. Adesso `curl https://quadro.gdahome.org/salute`
risponde anche `"versione":"26bad09"`, sette cifre da confrontare a occhio con
l'ultimo rilascio.

## 1.5.9.7

**Nella pagina Luci si accende dalla levetta, non da tutto il riquadro.** Prima
la card era un tasto solo: il disegno, il nome, lo stato, i cartellini —
dovunque si toccasse, la luce cambiava. Su una pagina di venti luci vuol dire
accenderne una ogni volta che si scorre col dito, o che ci si avvicina per
leggere quale sia quale.

Adesso quello che accende è la levetta a destra, e basta: è già lei a dire se
la luce è accesa, ed è lì che uno la cerca. Il resto della card si legge e si
tocca senza conseguenze. Vale anche nella lista che si apre dalla tessera
Luci — erano due disegni della stessa card, e sistemarne uno solo voleva dire
il guasto che resta in metà dei posti.

Resta com'era l'unica eccezione: una luce che si guarda e basta la levetta non
ce l'ha proprio, e lì il corpo della card apre le informazioni. Mai accendere,
mai spegnere.

## 1.5.9.6

**Le icone degli aggiornamenti adesso arrivano davvero.** Nella 1.5.9.4 quel
lavoro era tutto scritto e non funzionava niente: la casa non metteva nella
riga il _segno_ dell'aggiornamento — il pezzo da cui il quadro capisce quale
icona gli manca — e quindi il quadro non ne chiedeva mai una, e quindi non ne
arrivava mai una. Le prove guardavano i pezzi, uno per uno, e nessuna guardava
il giro intero: adesso c'è, e parte da quello che la casa manda davvero.

E con quella, altre cinque cose della stessa faccenda:

- **Un rapporto con le icone non viene più rifiutato.** La casa era disposta a
  mandarne fino a 192 KiB, che viaggiando diventano 256, e il quadro ne
  accettava 64 in tutto. Bastava un'icona un po' grossa: il rapporto tornava
  indietro, e siccome la casa si tiene l'elenco di quello che le è stato
  chiesto, al minuto dopo rimandava lo stesso pacco. Quella casa avrebbe smesso
  di dire come sta, per sempre, per un'icona.
- **Quando il quadro non chiede più niente, la casa smette di mandare.** Prima
  l'elenco di quello che era stato chiesto non si svuotava mai, e le stesse
  icone ripartivano ogni minuto anche dopo essere arrivate.
- **Se arriva una sola delle due metà, l'altra si richiede.** Note sì e icona
  no — succede, è uno scarico che va storto — e il segno risultava completo
  lo stesso: quell'icona non sarebbe arrivata mai più. Adesso la casa sa anche
  dire «di questa non ce n'è», che è un'altra cosa da «non è arrivata», e per
  un firmware la si smette di chiedere.
- **L'icona nella pagina si vede.** L'indirizzo era scritto in modo che il
  browser lo cercasse dentro `/console/`, dove non c'è: ogni icona salvata
  bene tornava un 404 e restava l'iniziale.
- **Il magazzino delle icone non gira più a vuoto.** Oltre le cinquecento se ne
  buttavano in ordine di impronta, che sembra caso ma è una regola: le stesse
  ogni volta. Arrivavano, si salvavano, si buttavano, si richiedevano. Adesso
  se ne va quello che nessuno nomina più.

**E una casa non può più avvelenare l'icona che vedono gli altri.** Il segno di
un aggiornamento si ricava da cose pubbliche — il nome e la versione — quindi
chiunque sa calcolare quello di un'applicazione diffusa; il magazzino è uno
solo per tutti e chi scrive per primo vince. Una casa sola, bucata o in
malafede, poteva mandare il segno di un aggiornamento che non ha con dentro
l'immagine e le note che voleva, e quella roba sarebbe comparsa nella pagina di
tutti gli installatori sotto il nome di un'applicazione vera. Adesso il segno
lo ricalcola il quadro dalla riga, e quello che arriva scritto serve solo a
vedere se combacia.

## 1.5.9.5

**Dall'app si aprono di nuovo il Cruscotto e la Gestione.** Non comparivano in
nessuna casa, nemmeno dove l'interruttore c'era: la domanda che il telefono fa
al ponte — «questa casa ha il cruscotto? ha la gestione?» — era scritta in
mezzo ai comandi della chat, e lì quella domanda non arriva mai. Il ponte la
riconosceva e poi rispondeva «non conosco»; l'app si sentiva dire di no e non
disegnava niente. Non erano il telefono né le opzioni: era una risposta scritta
in una stanza dove la domanda non entrava.

**E la voce «Gestione» nell'app adesso c'è.** Non era rotta: non era mai stata
fatta. Il ponte fabbrica da tempo la sua voce nella barra laterale di Home
Assistant, e nel menu dell'app quella voce non c'era proprio. Compare dove
compare quella — cioè solo dove c'è la chiave della gestione — e apre la stessa
pagina, non una copia rifatta.

**La barra in basso, su un tablet, non scrive più tutto accalcato.** Le regole
di quella barra per gli schermi che si toccano sono scritte per un telefono: la
linguetta si ferma a 72 punti e le voci si stringono a sinistra. Un tablet
appeso al muro le prendeva uguali, e si vedeva il risultato — le scritte una
addosso all'altra con mezza barra vuota a destra. Da 900 punti di larghezza in
su adesso le voci si dividono la riga che c'è, e la scritta torna leggibile.

## 1.5.9.4

**Nel cruscotto di chi installa, ogni aggiornamento ha la sua icona vera.**
Prima quella pagina mandava il browser di chi installa a prendersi l'icona su
`brands.home-assistant.io`, con una parola presa dal rapporto, e c'erano due
guai in uno: quel browser andava a farsi vedere da una macchina che non è la
sua, e quello che trovava era sbagliato — il logo di HACS al posto di quello
dell'applicazione (per un'integrazione installata da HACS quella parola **è**
`hacs`) e niente del tutto per un firmware, che una parola non ce l'ha.

Adesso l'icona giusta la manda la tua casa: gliela dà il suo Supervisor per gli
add-on e i marchi di Home Assistant per le integrazioni, che è esattamente
quello che l'add-on fa già per l'app sul telefono. Viaggia **una volta sola** —
è il quadro a dire quali icone non ha — e il tuo browser non ci va più.

**E il CHANGELOG si legge lì, senza uscire.** «Le note per intero» era un
collegamento che portava sul sito di chi ha scritto l'aggiornamento: leggere
cosa cambia prima di premere «Installa» voleva dire uscire dal cruscotto. Adesso
le note arrivano insieme all'icona e si aprono sotto la riga.

## 1.5.9.3

**Fra «Installa» e l'installazione che parte non passa più un minuto.** Passa un
giro di rete. La casa, dopo ogni rapporto, resta in linea col quadro: quando chi
ti ha montato l'impianto preme il tasto, la tua casa lo sente nell'istante, lo
fa, e manda subito il rapporto che dice com'è andata. Prima quel comando
aspettava lì finché la casa non ci ripassava.

Resta una casa che **bussa**: non si apre nessuna porta e non c'è niente in
ascolto. È la stessa richiesta del rapporto, tenuta aperta più a lungo, e vuole
la stessa chiave. E se non si può tenere — un router di mezzo, il quadro spento
— non si perde niente: il rapporto al minuto porta il comando come ha sempre
fatto. Questo è in più, non al posto.

**Le scritte della barra in basso non si accavallano più.** Su uno schermo
largo con molte voci si leggeva «ENERGELÆTTRODOMESTIAUTGESTIONE TERMICGA»: le
scritte uscivano dalla loro linguetta e finivano una sopra l'altra. Adesso
quello che non ci sta si taglia coi puntini — «ELETTRODOM…» dice quale voce è,
due parole incastrate non dicono niente — e la barra, se le voci sono tante, si
scorre invece di finire sotto il bordo.

## 1.5.9.2

**«Dispositivi non collegati» adesso sono dispositivi.** In una casa vera ne
contava centottanta — in una casa che ne ha una quarantina — e i nomi erano
«Automazioni Elettrodomestici 1», «Avvio Ritardato Conteggio Elettrodomestici»,
«Aggiornamento package elettrodomestici». Non erano dispositivi: erano aiutanti,
automazioni e sensori template, roba che un dispositivo non ce l'ha e non lo
deve avere. Un numero così non è impreciso, è inservibile — chi lo legge non
può sapere quali di quelle righe siano un guasto, e smette di guardarle tutte.

Adesso si guardano **solo le entità di un dispositivo vero**: quelli che in Home
Assistant stanno in «Dispositivi e integrazioni», Zigbee compreso. E se Home
Assistant non dà i suoi registri, quella riga dice «questa casa non lo dice»
invece di tirare a indovinare.

**La plancia diceva di essere la 1.4.32.** Si leggeva in due posti: sotto
«CONFIGURAZIONE» e nella diagnostica runtime. Quei numeri li scrive uno script
della plancia quando la si costruisce, e di GdAHome non sa niente; adesso si
rimettono in pari col nostro al momento di servirla, e non possono più
divergere.

**E il segno in cima a Configurazione è il logo di GdAHome.** Prima c'era una
casetta azzurra disegnata dentro la pagina — non il logo di nessuno, e nemmeno
il nostro — e aprendo quella schermata il marchio cambiava sotto gli occhi.
Adesso è lo stesso file della testata: il nostro, o quello di chi ti ha montato
l'impianto se ne ha uno.

## 1.5.9.1

**La plancia diceva di essere la 1.4.32.** Nella console, alla riga «La
plancia», e nella stessa riga che l'app fa vedere: un numero fermo a quattordici
versioni fa, mentre l'add-on e l'app dicevano 1.5.9. Non era rotto niente — la
plancia era quella giusta — ma un numero sbagliato su una riga che serve a
capire cosa si ha installato è peggio di un numero che non c'è.

Quel numero sta nella carta d'identità della plancia (`ORIGINE.json`) e non lo
scriveva nessuno: chi la sigilla se lo riporta avanti dal giro prima, quindi
restava fermo al giorno in cui qualcuno l'aveva scritto a mano. Adesso lo scrive
lo stesso programma che scrive gli altri tre, e una prova tiene ferma la regola
che siano lo stesso numero.

## 1.5.9

**La plancia porta il nome e il logo di chi ti ha fatto l'impianto.** Se la casa
te l'ha montata un installatore e lui il suo marchio l'ha caricato, la voce
nella barra laterale prende il suo nome al posto di «GdAHome», e in cima alla
plancia c'è il suo logo. Serve a te: il giorno che qualcosa non va, hai davanti
il nome di chi chiamare invece del nostro.

**Se togli l'installatore, torna GdAHome — e non perdi niente.** È la domanda
che conta, e la risposta è nel come: si cambia **solo il titolo**. La
configurazione della plancia sta sotto il _profilo_, e il profilo non si sfiora:
cambiare il titolo è come cambiare la targhetta sulla porta, quello che c'è
dentro la stanza non si muove. Tessere, colori, stanze, avvisi: tutto dov'era.

**E se la plancia l'hai rinominata tu, quel nome non lo tocca nessuno.** Né un
installatore che arriva, né uno che se ne va, né l'interruttore qui sotto. Si
tocca solo quello che ci abbiamo messo noi: «GdAHome», o il nome che ci aveva
messo l'installatore di prima.

**Il logo lo scarica il ponte, non il tuo browser.** Potrebbe prenderselo la
pagina da sola — il quadro lo serve a chiunque — e non si fa: ogni volta che
apri la plancia, il tuo browser andrebbe a farsi vedere da una macchina che non
è la tua, e chi tiene il quadro si troverebbe in mano gli orari in cui in casa
tua si guarda la plancia. Lo prende l'add-on, una volta al giorno, e da lì in
poi lo serve lui dalla rete di casa.

**C'è l'interruttore per dire di no:** _Casa › Lascia che la plancia porti il
marchio di chi ti ha fatto l'impianto_, acceso di serie. Spento resta GdAHome, e
non cambia nient'altro — il rapporto parte lo stesso.

**E nel cruscotto dell'installatore** il suo marchio sta in testata al posto del
nostro, col suo nome. Si carica dalla pagina «Abbina»: PNG, JPEG, WEBP o SVG
fino a 128 kB.

## 1.5.8

> **Prima di aggiornare, tieni sotto mano il codice del quadro** (e, se le usi,
> le chiavi del cruscotto e della gestione). Le caselle cambiano posto, e
> secondo come si comporta il Supervisor potrebbe toccarti rimetterle una
> volta. Le trovi dove sono adesso: Impostazioni › Add-on › GdAHome ›
> Configurazione.

**La configurazione è in sezioni.** Erano tredici caselle una sotto l'altra, e
le leggevano tre persone diverse di cui due non c'entravano niente: chi apriva
la scheda si trovava fra i piedi «La chiave della console» e «La chiave della
gestione» senza nessun modo di capire che non lo riguardavano.

Adesso sono cinque gruppi con un titolo:

- **La casa** — la tua parte, e per quasi tutti l'unica che conta
- **Chi installa** — solo se GdAHome lo monti in casa d'altri
- **Chi tiene il quadro** e **L'assistenza** — una casa sola al mondo ciascuna
- **Avanzate** — due numeri che non cambia quasi nessuno

Home Assistant non ha titoli di sezione: li disegna **solo** per le caselle
annidate. È l'unico modo che c'era, e il prezzo è quello scritto qui sopra. In
cambio il prefisso nel nome sparisce: «Casa · Da fuori casa» adesso è «Da fuori
casa» dentro «La casa», che è la stessa cosa detta una volta sola.

**E il cruscotto dell'installatore si legge a capitoli.** La scheda di una casa
era una colonna di dieci riquadri tutti sullo stesso piano: chi la apriva per
sapere cosa gli toccava se li leggeva tutti e dieci, e il collaudo — che è la
risposta — stava in mezzo alla macchina e alle versioni. Adesso ci sono tre
titoli, perché le domande che uno si fa aprendo un impianto sono tre: **Cosa
c'è da fare**, **Come sta**, **Cos'è di preciso**.

**Il ponte legge tutt'e due le forme.** Se il Supervisor si tiene quello che
avevi scritto, non ti accorgi di niente e la casa continua a mandare il suo
rapporto senza che tu tocchi nulla. Se lo butta, lo rimetti una volta e non
succede più.

## 1.5.7

**Via il bollo dalla testata del cruscotto e della gestione**, e il tasto del
menu di Home Assistant torna a sinistra, dov'è quello di Home Assistant e dove
uno lo cerca.

Ci si era sbattuto due volte. Quel tasto _galleggia_: sta nel documento di
fuori, sopra la pagina, e la pagina non sa di averlo addosso. A sinistra si
sedeva sopra il bollo; spostato a destra, si è seduto sulla nav. Scansarlo non
funziona — da una parte o dall'altra, sotto c'è sempre qualcosa.

Adesso non lo si scansa: **gli si fa spazio.** La pagina si accorge da sola di
stare dentro un riquadro e gli lascia il posto in cima, e solo lì: aperta in un
browser quel tasto non c'è, e un buco sarebbe solo un buco. Il bollo resta dove
serve davvero — accanto agli aggiornamenti di GdAHome, dove distingue la roba
nostra senza scaricare niente.

**Dal cruscotto si installa.** Era il pezzo che mancava: il quadro faceva
vedere cosa c'era da aggiornare in ogni casa e non c'era modo di farlo. Il
tasto «Installa su N case» stava lì da un anno senza essere agganciato a
niente — nessun `onclick`, nessuna chiamata — quindi non installava un bel
niente, e chi lo premeva non se ne accorgeva nemmeno.

**Verso casa tua non si apre nessuna porta.** È la cosa da leggere per prima.
Non c'è nessun buco nel router, nessun servizio in ascolto, nessun indirizzo da
difendere: è questa casa che ogni minuto manda il rapporto, e nella risposta
trova — qualche volta — una riga che dice cosa fare. Chi non manda il rapporto
non riceve niente, e chi toglie il codice smette di mandarlo.

**È un secondo interruttore, e nasce spento.** Nelle opzioni c'è
`Casa · Lascia che chi ti ha fatto l'impianto aggiorni da lontano`. Mandargli i
numeri l'hai già deciso incollando il codice; questa è un'altra decisione, e la
prendi tu. Spento — cioè finché non lo accendi — nel suo cruscotto il tasto non
c'è e al posto suo c'è scritto perché.

**Un verbo solo:** far partire un aggiornamento che questa casa _ha già in
attesa_, gli stessi che vedi tu in Impostazioni. Non apre la tua plancia, non
legge i tuoi sensori, non tocca la tua configurazione, non esegue comandi.
L'elenco dei verbi sta nel programma del ponte, non nel messaggio: una parola
che non è in quella lista viene rifiutata.

> I documenti dicevano da tempo che i verbi erano due, con `riavvia` accanto.
> Non c'è. Adesso i documenti dicono quello che c'è.

**Si nomina per nome e salto di versione**, non per entità — «Shelly Plus», da
`1.2.0` a `1.3.0` — perché nel rapporto l'entità non viaggia. Ne viene la regola
più utile di tutte: se nel frattempo quella versione è già stata installata, o
ne è uscita un'altra, il salto non torna e **non si fa niente**. Un tasto
premuto ieri non installa una cosa diversa oggi.

**Uno per volta**, e per questo non c'è nessun «installa tutti»: due insieme su
una casa sola vogliono dire non sapere quale dei due non è tornato. Il tasto
chiede conferma due volte, perché non stai premendo un tasto sul tuo computer.

**Dove si accende, detto dove serve.** Quando una casa non ha aperto la
manutenzione, il cruscotto dell'installatore adesso non dice solo «è chiusa»:
dice la strada esatta da fare — _Impostazioni › Add-on › GdAHome ›
Configurazione_, la casella col suo nome per intero — perché è lui che deve
spiegarla al cliente al telefono. Da lì non si accende: sarebbe il permesso che
se lo dà da solo.

**Quello che ti è stato fatto lo leggi tu.** Cosa è stato chiesto e com'è andata
stanno dentro il rapporto, e il rapporto nella scheda «Il quadro» si legge
parola per parola: non un riassunto di quello che è successo, la cosa stessa che
è partita. E nel registro dell'add-on c'è la riga con l'ora.

## 1.5.6.5

**Gli aggiornamenti nel quadro, con il logo e con cosa cambia.** Erano
pastigline: «Shelly Plus · 1.2.0 → 1.3.0», e basta. Nell'app quella stessa
schermata ha il logo di chi porta l'aggiornamento e le note della versione, e
non c'era nessun motivo perché il quadro ne mostrasse meno — è lo stesso
elenco, e chi lo guarda deve prendere la stessa decisione.

**Il logo si compone, non si scarica da un indirizzo che arriva.** Da casa
parte una _parola_ — `shelly`, `zha`, `homeassistant` — e l'indirizzo dei
marchi di Home Assistant lo sa il quadro. È la differenza fra una casa che
dice «il mio logo è questo» e una casa che dice «vai a bussare qui»: la
seconda, chiunque possa scrivere l'attributo di un'entità la può usare per
mandare il browser dell'installatore dove vuole. Roba nostra a parte, che
porta il bollo del quadro, disegnato nella pagina e mai scaricato.

Add-on e Home Assistant passano dalla stessa porta (`hassio`) e non hanno lo
stesso segno: un add-on la sua icona ce l'ha nella macchina di casa, e da
fuori non si prende — resta l'iniziale, che dice più del logo del Supervisor
ripetuto venti volte. Un firmware che arriva per MQTT porta il marchio di
Zigbee2MQTT, e solo se quell'add-on in casa c'è davvero.

**E la stessa riga la disegnano tutt'e due le schermate.** Prima erano due —
righe nella scheda di una casa, pastigline nella flotta — e una delle due
restava sempre indietro. Adesso è una.

## 1.5.6.4

**I dispositivi che non rispondono adesso hanno un nome.** Prima nel quadro
dell'installatore erano dodici pastiglie così: `#00a7`, `#033f`, `#03ad`.
Quattro cifre ricavate dal nome con un sale che non usciva da casa, e
servivano a dire _è lo stesso di ieri_ oppure _è un altro_ — cioè a
distinguere un apparecchio morto da una rete che balla.

Era la scelta giusta finché quella spia serviva a **sapere**. Non regge nel
momento in cui deve servire a **riparare**: davanti a dodici codici chi ha
montato l'impianto sa che dodici cose sono giù e non sa da dove cominciare, e
finisce che telefona a chi ci abita per farsi leggere i nomi — cioè quei nomi
escono lo stesso, per telefono, e il quadro non è servito a niente.

**Quello che parte adesso, detto per intero:** il nome dei dispositivi che in
quel momento non rispondono. Solo quelli. Di tutti gli altri — quelli che
funzionano — non parte nemmeno l'elenco: una casa con duecento apparecchi a
posto e due giù manda due nomi. Niente stati di sensori, niente persone,
niente SSID, niente indirizzo pubblico. Sta scritto nella casella dell'add-on
prima che tu incolli il codice, e nella scheda «Il quadro» lo rileggi parola
per parola, col tasto per smettere accanto.

**La spunta del collaudo segue.** Si chiamava «Nessuna entità sparita» e
contava le entità; adesso è **«Sono collegati tutti»** e conta gli apparecchi,
con le stesse parole del riquadro qui sopra. (Nella prima stesura era rimasta
indietro e diceva «undefined su 180», rossa per sempre: trovata guardando la
pagina, non le prove — che ora ci sono.)

**E si contano per apparecchio, non per entità.** Un termostato che se ne va
portava giù cinque righe — temperatura, umidità, batteria, e via — e adesso ne
fa una: «Termostato soggiorno». Il conto delle entità c'è lo stesso, sotto, che
è un'altra domanda. Il nome è quello che hai messo tu, se gliene hai messo uno:
«Frigo» si trova, `Shelly Plus Plug S-6A3F` no.

## 1.5.6.3

**Il tasto del menu si sedeva sopra il marchio della pagina.** Stava in alto a
sinistra, dove sta l'hamburger di Home Assistant — e lì sotto, nel Cruscotto e
nella Gestione, c'è già il marchio del quadro, che spuntava da sotto il tasto.

Ora sta in alto a destra. Non è dove uno se lo aspetta, ed è il prezzo: quel
tasto galleggia su una pagina che non sa di averlo addosso e non gli fa spazio.
Ma un tasto fuori posto si trova, una cosa coperta no.

## 1.5.6.2

**Il cruscotto dell'installatore si apriva bianco.** Colpa della 1.5.6.1, e di
un carattere: un backtick dentro un commento, dentro una stringa che i backtick
li usa per delimitarsi. Da lì in poi il file non era più un programma, e il
browser si fermava — pagina vuota, nessun messaggio, e niente nel registro
dell'add-on perché succedeva nel browser.

Niente di rotto nei dati: era solo la pagina che non si disegnava.

**E adesso una prova legge quel programma prima di te.** Erano 678, e nessuna
lo faceva: c'è chi lo legge come testo e chi ci cerca dei numeri, nessuna aveva
mai provato a leggerlo _come codice_. Era l'unico file del progetto che
arrivava a destinazione senza che nessuno l'avesse mai aperto.

## 1.5.6.1

_Tutto nel cruscotto di chi installa. Nelle case non cambia niente._

**Gli aggiornamenti si leggono per casa.** Erano raggruppati al contrario — un
riquadro per ogni cosa da installare, e sotto le case che ce l'hanno indietro —
perché con quaranta impianti la domanda è «chi è indietro su Home Assistant
Core». Reggeva su un gesto che non c'era: il tasto «Installa su N case» non è
mai stato collegato a niente. Restava solo il costo: con **una** casa sola,
sedici riquadri che dicono tutti «1 casa». Ora una casa per riquadro, con dentro
cosa le manca, e il nome si preme per aprirla.

**«Rinomina» non apre più il popup del browser.** Sul telefono si apriva come un
avviso di sistema — «la pagina all'indirizzo … indica» — cioè con l'aria di una
cosa andata storta. Ora è una casella nella pagina, col nome di adesso già
dentro da correggere.

**E la pastiglia di «Abbina» conta solo i codici in attesa.** Sommava anche le
case senza nome, così una casa appena abbinata lasciava acceso un «1» che si
legge in un modo solo: c'è un abbinamento che non è andato. Era andato.

## 1.5.6

**Se sbagli casella, adesso te lo dice.**

Nella scheda ci sono due caselle che vogliono una stringa a caso, e da fuori si
somigliano: il codice che abbina una casa, e la chiave con cui un installatore
apre il proprio cruscotto. Scambiarle è successo alla prima persona che ci ha
provato, e quello che si prendeva era un `403` a ogni giro — per sempre, perché
quella stringa un invito non lo sarà mai. Un guasto che non dice niente e non
smette manda a cercare il rotto nel quadro, non nella casella.

I due però si distinguono: **un codice di abbinamento è lungo sedici, una chiave
trentadue**. Adesso il conto lo fa la macchina, e dice quale delle due hai
incollato e dove va.

**E ogni casella dice in testa chi la deve compilare** — `Casa ·`,
`Installatore ·`, `Gestore ·`, `Assistenza ·`. Home Assistant non ha titoli di
sezione: disegna dodici caselle una sotto l'altra, e l'unico posto dove scrivere
«questa non è roba tua» è il nome. Dove il prefisso cambia, cambia il pubblico.

**L'hamburger è tornato.** Togliendo la barra di Home Assistant se ne andava
anche il modo di riaprire il suo menu: chi entrava nel Cruscotto o nella
Gestione restava dentro. Adesso c'è un tasto in alto a sinistra, dove
l'hamburger sta di solito.

E la pagina Abbina non dice più «quindici minuti» mentre il contatore ne mostra
millequattrocento, né manda a una casella che si chiama in un altro modo.

## 1.5.5.1

**La scheda dell'add-on si legge dall'alto in basso.**

Dodici caselle, e finora stavano in fila senza un ordine: «La chiave della
console» — che serve a una casa sola al mondo — stava in mezzo, fra i telefoni
e l'installatore. Chi leggeva dall'alto non aveva nessun modo di capire che
non era roba sua.

Adesso l'ordine è quello di chi legge: prima tutto quello che riguarda chi
abita la casa, poi le due caselle di chi installa, poi in fondo le tre chiavi
che restano vuote dappertutto tranne che in una casa.

**E i nomi dicono di quale cosa parlano.** In questa scheda ci sono tre codici
diversi — il QR che abbina un telefono, quello che dà l'installatore, e quello
che apre il cruscotto di chi installa — e finché uno si chiamava «Quanto vive
un codice» erano tre cose con un nome solo. Così anche «Giorni di silenzio»,
che era una poesia: adesso dice «Dopo quanto un telefono va riabbinato».

_Nell'app non cambia niente: è una correzione dell'add-on, e il numero
dell'app resta 1.5.5._

## 1.5.5

**Il codice si scrive una volta sola, e le due voci si aprono come la plancia.**

Chi apriva «Cruscotto installatore» dopo aver messo il codice nella scheda
dell'add-on se lo sentiva richiedere da capo. Due volte lo stesso codice, e la
seconda è quella che fa pensare che la prima non abbia funzionato. Adesso
l'add-on lo consegna alla pagina, e la pagina non chiede più niente.

Non finisce nell'indirizzo — un `#chiave=…` andrebbe nella barra del browser,
nella cronologia e in ogni schermata mandata per chiedere aiuto — ma in un
messaggio diretto alla sola pagina del quadro. Chi la chiave se l'era già
battuta a mano non se la vede cambiare sotto.

**E sopra quelle pagine non c'è più la barra di Home Assistant.** Titolo,
lente, matita: roba che sopra una pagina a tutto schermo non ci va, ed è lo
stesso difetto che la plancia aveva già risolto. Adesso lo risolvono con lo
stesso pezzo di codice, non con due copie.

Le due pagine si chiamano anche come le voci che le aprono — «Cruscotto
installatore» e «Gestione installatori» — invece di presentarsi con un nome
diverso da quello su cui hai appena premuto.

## Prima di questa, tre cose che si vedevano solo usandole

**La pagina del cruscotto chiedeva una chiave che quella porta non ha mai
aperto.** Diceva «è quella che sta sulla macchina come QUADRO_CHIAVE», mentre
il server ha sempre voluto la chiave dell'installatore — quella che gli dà chi
tiene il quadro. Un installatore andava a cercare una variabile d'ambiente su
un computer che non ha mai visto.

**Il codice di abbinamento scadeva mentre lo si incollava.** Quindici minuti,
in cui dovevano starci: copiarlo, aprire Home Assistant, trovare l'add-on,
incollare, salvare, far ripartire il ponte. E nel caso vero non lo incolla chi
lo genera: lo manda a chi ci abita, che lo farà stasera. Quello che ne usciva
era un «403 questa chiave non apre niente», che non dice «scaduto». Adesso
vive **un giorno**.

**E una casa che si presentava ci metteva due minuti a comparire.** Trenta
secondi prima del primo rapporto, più il giro, più un minuto di ricarica della
pagina: tutti numeri giusti quando il passo era un quarto d'ora, tutti
sbagliati adesso. Ora sono dodici secondi, ed è il momento in cui qualcuno sta
davvero guardando lo schermo.

## 1.5.4.1

**Tre nomi per la stessa cosa, nella stessa schermata.**

Nella scheda dell'add-on c'era scritto «il tuo **cruscotto**», e la casella
sotto chiedeva il codice della «**flotta**». Poi ne compariva un terzo, il
«**quadro**». Sono la stessa cosa guardata da tre punti diversi, ma chi apre
quella scheda non ha modo di saperlo: «flotta» e «quadro» erano parole prese
da dentro il codice, finite davanti a chi il codice non lo legge.

Adesso ogni casella parla la lingua di chi la deve riempire:

- chi abita la casa incolla **«Il codice di chi ti ha fatto l'impianto»**, e
  non deve imparare nessun nome nuovo;
- chi installa incolla **«Il codice del tuo cruscotto»**, che è la stessa
  parola dell'interruttore sopra e della voce nella barra laterale;
- chi gestisce gli installatori incolla **«La chiave per gestire gli
  installatori»**, che è il nome della voce che fa comparire.

**E tre commenti nel codice dicevano il falso.** Sostenevano che quelle chiavi
«non finiscono sul disco di nessuna casa» — vero fino alla 1.5.3, non più
dalla 1.5.4, che è la versione che ce le ha messe. Un commento che mente è
peggio di nessun commento: chi lo legge smette di verificare.

Quello che resta vero, e adesso è scritto per bene: dalla console il codice
del cruscotto **non esce**. Sta nelle opzioni perché è lì che dice se la
sezione esiste, ma servirlo a chi apre la pagina vorrebbe dire darlo a
chiunque, in casa, apra quella pagina.

_Nell'app non cambia niente: è una correzione dell'add-on, e il numero
dell'app resta 1.5.4._

## 1.5.4

**Le voci nella barra laterale non comparivano, e la colpa era dell'add-on.**

Chi accendeva l'interruttore non vedeva niente. Non era un permesso e non era
Home Assistant: il ponte creava la voce e un secondo dopo se la cancellava da
solo. Fa piazza pulita delle Plance che non ci sono più — giusto, se no
restano voci che non aprono più niente — e il Cruscotto e la Gestione
finivano in quel cestino perché il loro indirizzo comincia come quello delle
Plance. Adesso le salta.

**Senza il codice non c'è la porta, invece di una porta che non si apre.**

Le due chiavi si scrivono ora nella scheda dell'add-on, e sono loro a
decidere:

- il **Cruscotto** vuole l'interruttore «Questo Home Assistant è di chi
  installa» acceso **e** il codice della flotta. Da solo l'interruttore non
  apre più niente;
- la **Gestione** non ha più nessun interruttore. È una casa sola al mondo, e
  un interruttore su tutte le altre è un invito a premerlo: adesso c'è la sua
  chiave o non c'è la voce.

Prima bastava accendere, e la chiave la chiedeva la pagina — così non finiva
sul disco di nessuno, ed era il pregio. Il difetto era che chi accendeva per
curiosità, o in casa di un cliente, si trovava comunque una voce nella barra
laterale: una porta che non si apre, ma che si vede, e una porta che si vede è
una domanda a cui qualcuno deve rispondere.

**Il prezzo, detto per intero:** le opzioni di un add-on stanno su disco in
chiaro e finiscono nei backup. Sono chiavi da scrivere sul proprio Home
Assistant, non su quello di un cliente. In tutte le case che non c'entrano le
due caselle restano vuote e non fanno niente.

**E il rapporto al quadro parte ogni minuto**, non più ogni quarto d'ora — e
si può scendere fino a un minuto, prima il minimo era cinque. Con quindici
minuti di passo un impianto fermo alle 9:02 si sapeva alle 9:15, e in quel
quarto d'ora il cliente aveva già telefonato: cioè era successo esattamente
quello che il quadro doveva evitare. Chi non manda niente a nessun quadro —
cioè chiunque abbia quella casella vuota — non se ne accorge.

## 1.5.3

**Per chi tiene il quadro: la gestione degli installatori nella barra laterale.**

C'è un interruttore nuovo nella scheda dell'add-on, «Questo Home Assistant è di
chi tiene il quadro». Acceso, nella barra laterale compare **Gestione
installatori**: da lì aggiungi un installatore, gli dai il suo limite, gli rifai
la chiave se la perde, o lo togli.

È l'altra metà dell'interruttore della 1.5.2: quello è di chi gli impianti li
monta, questo di chi decide chi può montarli. È una casa sola al mondo, e sugli
Home Assistant di tutti gli altri quella voce non c'è — non nascosta: assente.

**Nessuna delle due chiavi si scrive nella scheda dell'add-on**, né quella della
flotta né quella di gestione: le chiede la pagina, e restano nel browser di chi
le digita. L'interruttore dice soltanto se la voce c'è, e chi lo accendesse
senza avere la chiave si troverebbe una pagina che gliela chiede e basta.

Da quella pagina, come sempre, si vede **quanti** impianti ha ognuno e non
quali.

## 1.5.2

**Per chi installa: il cruscotto anche nella barra laterale di Home Assistant.**

Con l'interruttore «installatore» acceso compare una voce nuova,
**Cruscotto installatore**, che apre gli impianti che hai montato senza uscire
da Home Assistant. È la stessa cosa che la 1.5.1 aveva messo nell'app: adesso
c'è in tutti e due i posti, e in tutti e due mostra il cruscotto vero — non una
copia, che prima o poi racconterebbe un'altra storia.

La voce la vede solo chi amministra: porta agli impianti dei clienti di
qualcuno, e Home Assistant in casa lo aprono anche i familiari. Spegnendo
l'interruttore sparisce subito.

_Nella 1.5.1 quella voce c'era già, ma nel posto sbagliato: stava
nell'integrazione DashboardModern, che dalla 1.4 non arriva più nelle case —
la plancia viene dall'add-on. Non faceva danno e non la vedeva nessuno._

## 1.5.1

**Se la casa te l'ha montata un installatore, adesso può accorgersi da solo
che qualcosa non va.**

Nella console di GdAHome c'è una scheda nuova, «Il quadro». Chi ti ha fatto
l'impianto ti dà un codice, tu lo incolli lì, e da quel momento questa casa
gli manda ogni quarto d'ora **poche righe di numeri**: le versioni, quanto è
pieno il disco, quali add-on girano, quante entità non rispondono. Così si
accorge che qualcosa si è fermato prima che tocchi a te telefonargli.

**Quello che parte lo puoi leggere.** Non «manda dei dati»: nella stessa
scheda c'è il testo esatto che esce da qui, parola per parola, e non un
riassunto — perché un riassunto di quello che esce è proprio la cosa di cui
ci si dovrebbe fidare. Accanto c'è il nome di chi lo riceve, e il tasto per
smettere.

E quello che **non** parte, detto per intero: nessun nome di entità, nessuna
stanza, nessuna persona, nessuno stato di nessun sensore, il nome del tuo
Wi-Fi no e il tuo indirizzo pubblico nemmeno. Senza codice incollato non
parte niente e non si apre nessuna connessione: la casella vuota è lo stato
di serie.

Per chi gli impianti li monta, c'è anche un interruttore «installatore» che
accende la voce per arrivare al proprio cruscotto.

## 1.5.0

**Su iPhone i disegni si vedevano solo una volta.**

Nella barra in fondo, nelle tessere della Home, nel menu della
configurazione: il primo disegno c'era, gli altri erano sagome vuote o nere.
Su Android e sul computer si vedevano tutti, e questa differenza è la
diagnosi.

Un disegno a colori sfumati tiene le sue sfumature in un pezzo a parte, e
ogni copia le chiama per nome. I nomi erano **tre, fissi**, e il pezzo che li
definiva stava in un solo posto della pagina: la prima copia se lo prendeva,
e le altre chiamavano un nome che dal loro punto di vista non esisteva.
Chrome quel riferimento lo segue lo stesso; Safari no, e ha ragione lui.

Adesso ogni disegno si porta dietro le sue sfumature, con un nome che dice da
quale posto viene — la tessera, la voce di menu, la riga di quella entità. Le
pagine, le schede e le finestre sono state guardate una per una, e quello che
si vede è identico a prima: cambia soltanto che adesso si vede su tutti i
telefoni. Nell'app le stesse figure sono un file per disegno, dove il difetto
non può nascere — e una prova tiene ferme le due copie, così non si
scollano.

**Il nome dell'entità non si vede più dove non serviva.**

Sotto il nome di una porta c'era `binary_sensor.porta_cantina`, sotto una
batteria `sensor.telecomando_battery`, dentro le finestre dei dispositivi la
stessa riga. È la risposta a una domanda che si fa chi **configura** — quale
entità ho messo in questa casella — e chi configura ha le sue schede, dove
l'identificativo c'è, si legge e serve. Chi apre una pagina vuole sapere se
la finestra è aperta.

Via da sei pagine (Varchi, Presenza, Batterie, Macchine e rete, Le tue
sezioni, Le tue entità) e dalle finestre: quella di cosa è acceso, il
dettaglio di un'allerta, quella di una luce o di una presa. Al suo posto,
dove prima non c'era, **lo stato scritto in parole**: «Aperta», «In
riproduzione», «Riscalda», in una pastiglia del colore della sezione. Nelle
schede della configurazione l'identificativo resta dov'era.

**Sette segnalazioni, chiuse.**

_Il sensore dei rifiuti_ (#28): il SAVNO di Conegliano scrive la frazione in
attributi che non guardavamo, e sette ritiri diventavano un solo «Altro».
Adesso Umido e Secco oggi, Verde fra tre giorni, Carta e Vetro fra sei — e un
ritiro che porta via due frazioni diventa due pastiglie, perché sono due
bidoni da mettere fuori.

_L'autonomia dell'UPS_ (#9): «il mio CyberPower mostra il tempo residuo in
secondi invece dei minuti». Erano 1800 secondi letti come 1800 minuti, cioè
trenta ore di autonomia su una batteria che ne fa mezz'ora — la risposta
opposta a quella che si cerca, nel momento in cui è andata via la corrente.
L'unità adesso si legge dall'entità, che la dichiara: a chi configura non si
chiede niente.

E poi l'auto, il citofono, le stanze, i varchi, il clima: ognuna col suo
perché, tutte verificate su una casa vera prima di chiuderle.

**Gli elettrodomestici dicono quello che stanno facendo** (#27, #20).

«In funzione, ma la card indica spenta»: una lavastoviglie Bosch con Home
Connect, e gli elettrodomestici Samsung con SmartThings. Le entità c'erano e
gli stati arrivavano — «su schermata classica Home Assistant tutto funziona
correttamente» — ma Home Connect non pubblica la parola, pubblica il suo
indirizzo dentro il protocollo: `BSH.Common.EnumType.OperationState.Run`.
Una macchina che dice chiarissimo «Run» cadeva in fondo alla scala e usciva
SPENTA.

Adesso si guarda anche l'ultimo pezzo, quello dopo l'ultimo punto, e la
scheda scrive la **fase** invece dell'indirizzo. Una pausa, poi, non è un
ciclo nuovo: la lavatrice fermata e ripresa resta lo stesso lavaggio.

**Il radar, e la riga rossa del meteo.**

La mappa di OpenStreetMap rispondeva «Access blocked» — tagliano fuori chi
non è un browser che naviga — e una mappa che non si disegna non è una scelta
da lasciare in una tendina: è uscita, e chi ce l'aveva scritta a mano viene
portato su quella che funziona.

E dove il meteo non dà le previsioni c'era una riga rossa che sembrava un
guasto. Non lo è: quell'entità dice che tempo fa adesso e basta. Adesso lo
dice così, dicendo anche dove si sceglie l'entità giusta — e che il radar qui
sopra è un'altra cosa e funziona per conto suo.

**Da fuori casa: il lucchetto, e il tasto che diceva di sì.**

«Il problema è il certificato, anche a me esce non sicuro.» Il certificato
era sano: erano le nostre chiamate. L'app aperta su un indirizzo `https`
bussa a tutti gli approdi della casa insieme, e fra quelli c'è l'indirizzo di
rete locale, che è `http://192.168.…` — il browser non lo lascia passare e
marca la pagina. Da una pagina cifrata adesso non si bussa in chiaro.

E il tasto «Apri nel browser», premuto quando la casa non è agganciata al
tramite, apriva un'app che girava venticinque secondi e poi diceva «non trovo
la casa». La risposta c'era dopo un secondo — «questa casa adesso non è
collegata» — e restava nell'attesa. Adesso si legge subito, e la console lo
dice **prima**, accanto al tasto. Il perché di un filo che non si apre, poi,
non è più `getaddrinfo ENOTFOUND`: è «il nome non si risolve», «porta
chiusa», «nessuno risponde», «certificato scaduto», col rimedio accanto e la
riga tecnica in fondo per chi la vuole.

**Le didascalie e la fascia, misurate invece che indovinate.**

«Sistema le didascalie tagliate a metà parola»: non erano tagliate — chi non
ci sta prende un nastro che scorre avanti e indietro, e il bordo sfuma per
dire che il testo continua. Solo che sfumava **anche** dove il testo finiva
lì. Adesso il velo compare solo dal lato in cui c'è davvero altro.

E la fascia sotto il meteo si fermava quindici pixel sotto la propria
sfumatura, ai due capi della corsa: la prima e l'ultima pastiglia — quelle
che si sta aspettando — restavano sotto il velo senza più strada per
uscirne.

**Il ritratto senza buchi, e le tapparelle che non sono finestre.**

Due cose trovate guardando fotogramma per fotogramma il video di una casa
vera. Accanto a una faccia c'era un cerchio vuoto che sembrava un'icona non
arrivata: era il pallino di presenza, disegnato sempre, che per chi non ha
un'attività nota non aveva niente da mettere dentro — adesso, se non ha
niente da dire, non c'è. E una tapparella contata fra le finestre aperte
faceva dire «2 finestre aperte» a una casa che ne aveva una.

## 1.4.32.16

**La barra delle sezioni non si legge più attraverso.**

Su un tablet girato, sotto la barra si leggevano i titoli delle tessere che
le passavano dietro — «TEMPERATURA», «AUTO», «BATTERIE», «ARIA» — in
filigrana sopra i nomi della barra stessa. Non sembrava una barra di vetro:
sembrava un disegno doppio.

Misurato nel browser, non indovinato: col tema chiaro il fondo della barra
stava a `rgba(255,255,255,.92)` e il vetro smerigliato era **spento**.
Spento per una buona ragione — una sfocatura a schermo intero il browser la
ricompone a ogni scorrimento, ed è un costo che questa plancia si è levata
di mezzo — ma senza vetro quell'otto per cento di trasparenza non è una
macchia: è testo nitido. Sul telefono non si vedeva perché lì la barra sta
ritirata; su un tablet sta sempre in fondo.

La cura è il fondo **pieno**, non il vetro riacceso: dietro non passa più
niente da sfocare e il risparmio resta dov'era. Dal fondo della pagina la
barra la staccano l'ombra e il suo bordo chiaro, che c'erano già. Vale nei
due temi e solo quando la barra è in vista — tirata fuori, o tenuta ferma da
chi l'ha scelta così: ritirata resta com'era.

**E lo spazio in fondo alla pagina non c'entrava.** L'ho misurato prima di
toccarlo: arrivati in fondo, l'ultima tessera si porta sopra la barra. Quello
che si vede a mezza pagina è una barra che galleggia, ed è quello che fa una
barra che galleggia: per non averla mai sopra niente va messa di lato, e
quella è un'altra cosa — tutto il carrello delle sezioni è orizzontale.

## 1.4.32.15

**La barra delle sezioni su un tablet: i disegni alla loro misura vera, e il
nome che si legge.**

Le misure di serie sono quelle di un telefono tenuto in mano: il disegno di
una sezione sta in ventiquattro punti e il suo nome è scritto in **nove**.
Su un tablet in orizzontale, a mezzo metro dagli occhi, quei nove punti sono
una riga grigia che si indovina.

I disegni delle sezioni sono SVG col riquadro «0 0 32»: portarli a
trentadue non è ingrandirli, è **smetterli di rimpicciolire** — una figura
fitta schiacciata a tre quarti perde le linee sottili, e si vede. Il nome
passa da nove a dodici punti.

E la spaziatura si stringe per fare posto: i fianchi di ogni sezione da
quattordici a dodici punti, lo spazio fra una e l'altra da dodici a dieci.
Il conto torna: su un tablet largo milleottanta le sezioni ci stanno tutte
come prima, senza che la barra cominci a scorrere. Insieme a loro cresce lo
spazio riservato in fondo alla pagina — sedici punti, quanto è cresciuta la
barra — se no la barra più alta si mangiava proprio la distanza che serviva
a non coprire l'ultima tessera.

**Sul telefono non cambia niente, nemmeno girato.** La regola vuole almeno
settecentosessantotto punti di larghezza **e** seicento di altezza: un
telefono in orizzontale ha la prima misura e non la seconda, e su uno
schermo alto trecentonovanta una barra più alta si mangia le tessere.

## 1.4.32.15

**Il rapporto: la casa può dire come sta a chi te l'ha montata.**

Se l'impianto te l'ha fatto un installatore, adesso può darti una riga da
incollare nella casella **«Il quadro di chi ti ha fatto l'impianto»**: da quel
momento questa casa gli manda ogni quarto d'ora poche righe di numeri — le
versioni, quanto è pieno il disco, quali add-on girano, quante entità non
rispondono — e lui si accorge che qualcosa non va prima che tocchi a te
telefonargli.

**Senza quella riga non parte niente**, e non si apre nessuna connessione: in
una casa qualunque questo pezzo è codice che non gira.

**Nel rapporto non c'è niente di tuo.** Nessun nome di entità, nessuna
stanza, nessuna persona, nessuno stato di nessun sensore; il nome del tuo
Wi-Fi no, e il tuo indirizzo pubblico nemmeno. La regola si dice così: cosa
c'è nella scatola, non chi ci abita — «Mosquitto broker» ed `eth0` sono nomi
di prodotti e di schede. Le entità che non rispondono partono come quattro
cifre, con un sale che nasce in questa casa e non esce: servono a dire «è lo
stesso di ieri», e a niente di più. Non è una promessa scritta in un
documento: è una prova che compila un rapporto da una casa piena di nomi che
raccontano una famiglia e controlla che non ne esca nemmeno uno.

L'indirizzo **sulla rete di casa** invece c'è, ed è voluto: `192.168.1.50` non
dice chi sei, e a chi ripara queste macchine serve tutti i giorni.

E dove non si sa, si dice che non si sa. CPU, memoria e temperatura della
macchina il Supervisor non le ha — quelle che offre sono del suo contenitore,
non del ferro — e senza l'integrazione System Monitor restano vuote invece di
diventare zero: uno zero rassicurante su una scheda in ginocchio è peggio di
niente.

Non passa dal centralino di GdAHome: va dalla casa al quadro e basta.

**E lo puoi leggere e fermare da qui.** In questa pagina, dove quella casella è
piena, compare la scheda «Il quadro di chi ti ha fatto l'impianto»: c'è scritto
a chi parla la tua casa e ogni quanto, e sotto «Cosa parte da qui» c'è
**l'ultimo rapporto spedito per intero**, com'è partita. Non un riassunto: il
testo. Un riassunto di quello che esce sarebbe esattamente la cosa di cui
dovresti fidarti.

Il tasto **«Smetti di mandarla»** ferma tutto adesso e svuota anche la casella,
perché se no al prossimo riavvio ricomincerebbe da sola. Se non ci riesce te lo
dice, e ti dice cosa fare a mano.

## 1.4.32.14

**La pastiglia dei rifiuti non si scrive due volte.**

«Indicazione rifiuti sulla pastiglia doppia»: nella fascia sotto il meteo
c'erano «Vetro OGGI» e «Vetro OGGI», e accanto restava posto per una
notizia sola invece di due. Chi scende le scale ha un bidone, non due.

Da dove veniva: nella plancia la regola «stesso materiale e stesso giorno è
lo stesso bidone» c'era già, ma solo per «il prossimo ritiro». Le **righe**
— quelle che finiscono nell'elenco della tessera e nella fascia — mettevano
in fila i sensori per materiale e il «Calendario dei ritiri» senza
guardarsi. Adesso la regola vale anche lì, ed è scritta una volta sola nel
modello dei rifiuti.

E sulla fascia c'è una seconda rete: due righe che si **leggono uguali** —
stesso segno, stesso nome, stesso giorno — sono una pastiglia sola. Così
chi ha due integrazioni che nominano lo stesso bidone non vede la scritta
doppia, e la sua configurazione non si tocca: nell'elenco della tessera ci
sono tutte e due, col loro nome.

**E i loghi degli aggiornamenti si aprono alla misura in cui si vedono.**
Arrivano a 256 punti per lato e nel riquadro se ne disegnano trentadue:
aperti com'erano, ognuno si teneva in memoria un quarto di mega — tre per
una casa con dodici aggiornamenti — e adesso sono sedici kilobyte a testa.
Non è la cura dello scatto che si vede da browser: quello l'ho misurato sul
banco e i tempi non si muovono. È memoria che non serviva a niente.

## 1.4.32.13

**Gli interruttori Zigbee prendono il segno di Zigbee2MQTT, non quello di
MQTT.**

Nella 1.4.32.12 la seconda strada era il marchio dell'integrazione, e per
i firmware Zigbee l'integrazione è `mqtt`: nei riquadri è uscito il logo
di MQTT. Che è vero e non serve a niente — MQTT è la **strada** che quel
firmware ha fatto per arrivare, non chi comanda l'interruttore. Tre
interruttori col logo di MQTT dicono quanto tre «S».

Chi li comanda sta in casa, ed è l'add-on di Zigbee2MQTT. Il suo segno si
prende da lì, dalla macchina di casa, senza chiedere niente fuori — e si
trova senza una domanda in più: Home Assistant fa un'entità `update.` per
**ogni** add-on installato, anche per quelli a posto, e ognuna si porta
dietro l'indirizzo della sua icona. Il ponte quegli stati li ha già in
mano.

Se Zigbee2MQTT gira da un'altra parte e in casa quell'add-on non c'è, non
si mette niente e resta l'iniziale: meno di un logo, ma non il nome di
un'altra cosa.

**E un marchio che non esiste adesso è un no.** I marchi di Home Assistant
servono lo stesso indirizzo in due modi, e in quello che il ponte usava
un'integrazione senza marchio non risponde «non c'è»: risponde con un
disegno che dice «logo mancante». Il telefono lo prendeva per un logo e lo
disegnava, al posto dell'iniziale. Ora quella strada chiede l'indirizzo
che risponde `404`, e l'iniziale torna al suo posto.

## 1.4.32.12

**Il logo di chi non ne dichiara uno: lo si chiede al registro.**

Nella 1.4.32.11 c'è scritto che gli interruttori Zigbee restano con la
loro iniziale, e che quella era la risposta giusta. Non lo era: tre «S»
identiche per «Switch casa», «Switch della mansarda» e «Switch tavernetta» non
dicono niente, e una riga che non si distingue dalle altre due tanto vale
che non ci sia.

Loro un indirizzo per il segno non lo dichiarano affatto. Però si sa **da
dove vengono**: il registro delle entità di Home Assistant dice
l'integrazione — `mqtt` per chi passa da Zigbee2MQTT, `zha` per chi parla
con la chiavetta — e le integrazioni hanno tutte il loro marchio. È lo
stesso segno che Home Assistant fa vedere nella pagina delle
integrazioni: non è il logo dell'interruttore, ed è quello di chi lo porta
in casa.

Così le strade diventano due, e la seconda si prende solo quando la prima
non c'è. Il registro lo si chiede una volta per entità, e solo per quelle
che aspettano davvero un aggiornamento; la risposta si tiene, anche
quando è «non si sa», che è un modo di non richiedere due volte una cosa
già chiesta.

## 1.4.32.11

**L'icona di un add-on la chiede al Supervisor, e non a Home Assistant.**

La 1.4.32.10 ha fatto scrivere nel registro cosa risponde un logo che non
arriva, e la prima casa vera lo ha detto subito:

```
il logo di update.studio_code_server_update:
/api/hassio/addons/a0d7b954_vscode/icon ha risposto 403
```

L'indirizzo era giusto — lo dichiara Home Assistant — ed era Home
Assistant a rifiutarlo. Quella strada, dentro Home Assistant, è un
passaggio verso il Supervisor con le **sue** regole di permesso: il segno
che l'add-on ha è quello del Supervisor, non di un utente amministratore,
e per l'icona di un add-on che non è lui la risposta è no. Per l'icona di
GdAHome no, perché quella è la sua.

Al Supervisor la stessa cosa si chiede diretta, col suo segno — ed è
proprio per questo che il manifesto dichiara `hassio_role: manager`. Una
strada in meno in mezzo, e le regole di quella strada non c'entrano più.

Gli interruttori Zigbee restano con la loro iniziale, e quella è la
risposta giusta: non hanno un logo da nessuna parte, e anche Home
Assistant, nella sua pagina, per quelli disegna un segno generico.

## 1.4.32.10

**I loghi che non arrivano lo dicono, invece di sparire in silenzio.**

Nella 1.4.32.9 ogni riga degli aggiornamenti ha preso il suo segno, e in
una casa vera alcuni si vedevano e altri no — l'add-on con la sua icona sì,
Home Assistant sì, un add-on qualunque no, gli interruttori Zigbee no. Non
era il logo il problema: era che **non c'era modo di sapere perché**. Tre
silenzi, e sono chiusi tutti e tre.

Un 404 di Home Assistant è una risposta _riuscita_ con dentro un no, e
diventava «niente logo» senza lasciare traccia: da fuori non si poteva
distinguere un indirizzo storto, un segno non passato, e un add-on che
un'icona non ce l'ha. Adesso il registro dell'add-on scrive, per ogni logo
che non arriva, **dove** ha chiesto e **cosa gli ha risposto**.

Un salto di indirizzo — un `301` — tornava anche lui come una risposta
riuscita, con dentro niente. Ora si segue, uno solo, e solo verso un
indirizzo che sarebbe passato comunque.

E il terzo, che era il peggiore: **una caduta diventava «non ce n'è uno»,
per sempre.** Il filo che cade un momento, i marchi che non rispondono, un
`502` — e quella riga restava con l'iniziale fino a che l'app non si
riapriva. Adesso un intoppo si riprova alla lettura dopo; solo un
indirizzo che non esiste resta un no, perché domani non risponderà in un
altro modo.

I segni si chiedono a gruppi di quattro invece di uno per volta: uno per
volta il decimo aspettava i nove prima di lui, e uno lento teneva fermi
tutti quelli dopo. In una casa con dieci aggiornamenti si vedeva.

**E le correzioni dell'add-on adesso sono cento invece di dieci.** Il
quarto numero aveva una cifra sola, e dieci sono finite proprio qui: la
1.4.32.10 dava lo stesso numero di costruzione della 1.4.33 — un numero
che il negozio rifiuta, e non il giorno dello sbaglio, il giorno che si fa
la plancia nuova.

## 1.4.32.9

**Gli aggiornamenti di casa, con i loghi, e queste note lette dentro l'app.**

Se stai leggendo questo **dentro GdAHome**, in un foglio che è salito dal
basso e che porta «Installa» in fondo, allora la cosa principale di questa
versione funziona: prima quel tasto si chiamava «Cosa cambia in questa
versione» e apriva una pagina di GitHub nel browser — su un telefono voleva
dire uscire dall'app, cercare la versione giusta in mezzo a tutte, e tornare
indietro a memoria a ritrovare la riga da cui si era partiti. Adesso le note
le chiede a Home Assistant, con lo stesso comando che usa la sua finestra, e
le mostra qui.

Si comincia da **questa** versione e non dal principio del file: il numero sta
già scritto in testa al foglio, e chi ha appena premuto su una versione non
vuole leggere l'introduzione di un changelog. Le versioni di prima restano
sotto, che è dove si vanno a cercare. E dove Home Assistant le note non le sa
dare — un firmware, un'integrazione vecchia — il foglio lo dice invece di
restare bianco, e offre la pagina di fuori come ultima spiaggia.

**E ogni riga ha il suo segno.** Sei righe con sei nomi scritti si leggono una
per una; col logo davanti si riconosce quello che si cerca senza leggere. Il
quadrato di GdAHome, la casa di Home Assistant, il marchio dell'add-on: li
dichiara Home Assistant, e li va a prendere l'add-on — l'icona di un add-on
dalla casa, col suo segno, e il marchio di un'integrazione dai marchi di Home
Assistant. Chi non ne ha uno tiene la sua iniziale in un quadrato come gli
altri, che non è un buco in attesa.

Guardando la sezione, tre cose che si vedono e basta:

- **i tasti non sono più barre.** Sei schede una sotto l'altra, con sei barre
  azzurre larghe tutta la pagina, erano un muro: sei aggiornamenti facevano
  due schermate e mezzo di telefono. Adesso «Installa» è della sua misura e
  sta sulla riga del nome, e sei aggiornamenti ci stanno in una schermata;
- **le versioni si leggono.** Erano una riga grigia, e due versioni si
  somigliano per definizione: `1.4.32.8 → 1.4.32.9` grigio su grigio non si
  legge, si indovina. Quella nuova adesso è in evidenza, con le cifre a
  larghezza fissa perché il numero non balli;
- **su uno schermo da computer la colonna si ferma.** Prima il tasto finiva un
  metro a destra di quello che si era appena letto: si guardava a sinistra e
  si premeva a destra, col vuoto in mezzo.

## 1.4.32.8

**Il firewall dell'ufficio, spiegato dove si legge l'indirizzo.**

«FortiGuard Intrusion Prevention — Access Blocked», al posto dell'app, con
scritto `Category: Newly Registered Domain`. Chi l'ha vista ha pensato che
fosse rotto qualcosa, o peggio che GdAHome fosse su una lista nera, e l'ha
mandata a chiedere.

Non e' ne' l'una ne' l'altra: quella categoria guarda **la data di
registrazione** del dominio, non cosa c'e' dentro, e molti firewall aziendali la
tengono chiusa di serie come euristica contro il phishing. Passa da se' quando
il dominio esce dalla finestra. E intanto, su quella rete, la strada c'e' gia':
«Qui dentro» e' la stessa app servita dall'add-on, in locale, e l'app sul
telefono su quel Wi-Fi va diretta alla casa senza uscire.

Adesso c'e' scritto, nelle due lingue, accanto all'indirizzo «Da fuori casa»:
e' li' che quell'indirizzo si legge e si copia, quindi e' li' che serve —
«Due cose da sapere» sono diventate tre.

## 1.4.32.7

**Le correzioni non arrivavano, e nessuno lo diceva.**

La 1.4.32.6 toglieva la barra di Home Assistant sopra la plancia. Chi ha
aggiornato ha visto la barra ancora li', ed era vero: non era la correzione, era
il modo in cui arriva.

L'indirizzo della cartina porta la versione dell'add-on (`?v=1.4.32.7`) proprio
perche' il browser non si tenga quella di ieri. Ma l'elenco delle risorse Home
Assistant lo legge **all'avvio della pagina**: su una pagina di Home Assistant
gia' aperta continua a girare la cartina di prima, e qualunque cosa ci sia
dentro quella nuova non si vede. Serve una ricarica, una per aggiornamento — e
di questo non parlava nessuno: la console diceva che andava tutto bene, e i log
tacevano. Lo dicevamo solo la primissima volta, quando la cartina non c'era
ancora.

Adesso lo dicono la console — con la versione della cartina che Lovelace ha in
elenco, accanto — e i log dell'add-on. Nella Plancia invece non si tocca niente:
con la cartina di prima ancora in pagina la plancia si apre, e metterci un
foglietto vorrebbe dire cancellare una plancia che funziona a ogni
aggiornamento.

**E «non hai ancora collegato le tue entita'» su una plancia configurata.**

Due difetti diversi, e la 1.4.32.6 ne aveva curato uno solo. L'altro non c'entra
il filo lento: le quattro domande che la plancia si fa per decidere se e' vuota
guardano le entita', le stanze, le unita' clima e le luci. Una plancia fatta di
`HOME`, `AUTO`, `MUSICA`, `APRI PORTE` e `CONFIG` non ne riempie **nessuna** — e
la plancia diceva «non hai ancora collegato le tue entita'» a chi quelle sezioni
se le era fatte una per una.

Il ponte le chiavi le conta tutte, non quattro. Quindi quando il ponte dice
«questa plancia e' configurata» l'avviso non compare piu', nemmeno a
configurazione arrivata: fra le due risposte si tiene quella meglio informata. E
su una casa che davvero non ha niente l'avviso compare subito, com'e' giusto.

## 1.4.32.6

**La barra di Home Assistant sopra la plancia, e l'avviso che diceva una bugia.**

Due cose che si vedono, e vengono dalla stessa radice: la plancia ha cambiato
casa. Prima la portava un'integrazione, come **pannello**; adesso la porta
l'add-on, come tessera in una Plancia di Home Assistant.

**La barra.** Un pannello non ha niente sopra. Una dashboard Lovelace ha
_sempre_ la sua barra — il titolo, la lente, il piu', la matita — e quella barra
sopra la plancia non ci va. Il modo chiosco la copriva, ma da solo si accende
soltanto su uno schermo stretto comandato da un dito: su un tablet appeso al
muro e su un computer bisognava saperlo. Adesso la barra va via da se', e con
lei lo spazio che si teneva; torna se la dashboard entra in modifica, perche' e'
li' che sta «Fatto», e resta dov'e' in una vista a griglia, dove porta le
linguette per cambiare pagina. Chi la vuole comunque scrive `barra: true` nella
tessera.

**«Non hai ancora collegato le tue entita'».** Quell'avviso non deve comparire a
chi le ha collegate, e un guardiano c'era proprio per questo: tiene occupato il
posto dell'avviso finche' la configurazione — che arriva sul filo, dopo la
pagina — non e' arrivata. Solo che si arrendeva allo scadere di un orologio di
dodici secondi, e allo scadere l'avviso lo scriveva. In casa non si vedeva. Dal
browser, da fuori, dove i file della plancia arrivano **anche loro** sul filo un
pezzo per volta, dodici secondi finiscono prima che la pagina sia in piedi: e la
plancia diceva «configurala» a una casa con diciassette sezioni dentro. Poi non
se ne andava piu'.

L'orologio non serviva a misurare il filo: serviva a indovinare una cosa che il
ponte sa, perche' la configurazione la tiene lui. Adesso la dice, e l'orologio
non decide piu' niente: su una casa configurata si aspetta quanto serve; su una
casa che non ha niente l'avviso compare subito, invece che dopo dodici secondi.

## 1.4.32.5

**«Errore di configurazione»: il caso più frequente era ancora nudo.**

La 1.4.32.2 metteva il foglietto che spiega **solo** quando Home Assistant non
serve il file della tessera — cioè quando serve un riavvio. Ma nelle case che
hanno HACS la cartella `www` c'è da sempre, quindi quel caso non scatta: lì
manca **una ricarica della pagina**, perché la risorsa Lovelace è stata
dichiarata adesso e una pagina già aperta i file nuovi non li va a prendere. E
in quel caso compariva l'errore nudo.

Adesso la Plancia lo dice, con le parole giuste: «ricarica questa pagina, o
**F5**». E la tessera torna al suo posto da sé.

È lo stesso difetto che l'integrazione DashboardModern si è sentita segnalare
**dieci volte**, dall'altro lato: là funzionava il pannello e cadeva la
dashboard, qui funziona il pulsante della console e cadeva la voce nella barra
laterale. Le due strade non usano lo stesso pezzo di codice — una si carica da
sé, l'altra ha bisogno che il suo modulo sia arrivato alla pagina.

## 1.4.32.4

**«Errore di configurazione»: adesso l'add-on dice quale dei casi è.** Erano
cinque, e uno solo si aggiusta riavviando. Il più ostinato è una **Plancia
rimasta dall'integrazione DashboardModern**: quella voce apre con l'errore per
sempre, e riavviare non serve. L'add-on lo sapeva — lo scriveva nel registro —
e non lo diceva a nessuno. Adesso lo dice nella sua scheda e con un avviso in
Home Assistant, col nome della voce e dove si leva (Impostazioni → Dashboard).
Non la tocca: una dashboard è di chi ci abita.

**E l'anello del pannello si è aperto.** Nella console il tasto «Apri GdAHome»
apre l'app in questa stessa scheda — deve restare così, se no quell'indirizzo
dopo qualche minuto risponde 401. Ma l'app, senza nessuna casa abbinata,
diceva «apri GdAHome dalla barra laterale e premi Genera QR code», e la barra
laterale riportava all'app: il codice non si generava **mai**. Adesso l'app sa
di essere servita dall'add-on, e ha un tasto che riporta alla console.

E nella scheda dell'add-on, in cima: **GdAHome è un add-on, non
un'integrazione, e su HACS non si mette.** HACS lo rifiuta e non dice perché.

## 1.4.32.3

**Le segnalazioni si aprono anche da Home Assistant.**

Nella plancia la finestra «Segnalazioni» c'era già, col suo modulo — ma sopra
c'era una riga rossa, «Le segnalazioni stanno nell'app, non nella plancia», e
sotto «l'invio non è configurato su questa plancia». Chi sta davanti a Home
Assistant e trova un difetto è nel momento esatto in cui vuole dirlo, e gli si
rispondeva «scaricati l'app».

Adesso passano, e dalla **stessa strada dell'app**: il ponte, il centralino, la
issue. Niente account GitHub da collegare, niente codice a sei cifre — che è la
differenza vera con come lo faceva l'integrazione di DashboardModern.

E si distinguono: sulla issue l'etichetta è **`da-home-assistant`** invece di
`da-app`. La stampa il ponte, non chi scrive: le due strade sono due comandi
diversi, e quale dei due sia arrivato lo sa solo lui.

Restano nella console dell'app i tre comandi di chi risponde — la coda di tutte
le case, prendersi una segnalazione, rispondere come manutentore. Da qui si
scrive, si rilegge e si risponde sotto le proprie: quello che serve a chi ha un
problema.

## 1.4.32.2

**La plancia non si apre più dicendo «Errore di configurazione».**

Era il difetto peggiore che questo add-on abbia avuto, perché non somigliava a
un difetto: la voce nella barra laterale c'era, si apriva, e dentro c'era
scritto «Errore di configurazione» e nient'altro — nessun motivo, niente da
fare.

Il motivo era uno: il file che disegna quella pagina sta nella cartella `www`
della configurazione, e Home Assistant apre quella cartella **soltanto quando
parte**. In una casa che non l'aveva — quasi tutte — la cartella la fa
GdAHome al primo avvio, e fino al riavvio dopo Home Assistant quel file non lo
serve a nessuno.

Adesso l'add-on lo chiede a Home Assistant invece di darlo per fatto, e quando
la risposta è no:

- nella Plancia ci scrive **la frase invece dell'errore**: cosa manca, e dove
  si preme per sistemarlo (Impostazioni → Sistema → Riavvia Home Assistant);
- accende un **avviso** nella campanella di Home Assistant, che è dove chi ci
  abita guarda — non nel registro di un add-on;
- e **ci ripensa da sé**: al riavvio di Home Assistant la pagina torna a essere
  la plancia e l'avviso sparisce, senza che nessuno debba riavviare l'add-on.

Nella scheda dell'add-on, sotto le plance, adesso si legge anche cosa vede in
questo momento chi apre quella voce.

## 1.4.32.1

La plancia di DashboardModern **1.4.32** dentro l'add-on: il meteo nella
testata, e quarantadue file cambiati.

## 1.4.32

Gli **aggiornamenti di casa nel menu dell'app**: chi usa GdAHome dal telefono
vede gli aggiornamenti che Home Assistant ha da fare, li installa da lì e può
riavviare, senza entrare in Home Assistant.

## 1.4.31

La plancia **1.4.31**, e chi aveva la dashboard installata in Home Assistant
non ricomincia da zero: la sua configurazione la ritrova.

## 1.4.30

La plancia **1.4.30**, con le due correzioni della 1.4.28.

## 1.4.28

La plancia **1.4.28**.

## 1.4.27

La plancia **1.4.27**, e in mezzo: GdAHome parla **italiano e inglese** — l'app,
la plancia, questa scheda e le opzioni qui sotto — il menu dell'app si apre dai
tre trattini della plancia e dal tasto indietro, e in casa il telefono va
dritto al ponte invece di fare il giro dal centralino.

## 1.4.26

La plancia **1.4.26**, e **chi vede una plancia**: si scelgono gli utenti di
Home Assistant che ce l'hanno, e chi non è fra quelli non la trova nemmeno
nella barra laterale. Togliere il permesso vale subito, senza riaprire l'app.

## 1.4.25

La plancia **1.4.25**, il logo dell'add-on, e via la casella del gettone dalle
opzioni: una casella che tutti lasciano vuota prima o poi qualcuno la riempie.

## 1.4.24

L'add-on si chiama **GdAHome**. Prima si chiamava «ponte», che è come si chiama
ancora dentro il programma: lì è quello che fa, qui è quello che si vede.
